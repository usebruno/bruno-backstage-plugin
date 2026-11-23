import { ConfigReader } from '@backstage/config';
import { NotFoundError, NotModifiedError } from '@backstage/errors';
import { mockServices } from '@backstage/backend-test-utils';
import { CacheService, UrlReaderService } from '@backstage/backend-plugin-api';
import { JsonValue } from '@backstage/types';
import { createManifestProbe } from './manifestProbe';
import { createScmProviderRegistry } from '../scm';
import { readTreeWithEtag } from '../scm/readTree';
import { ScmProvider, TreeIdentityCheck } from '../scm/types';

jest.mock('../scm', () => ({ createScmProviderRegistry: jest.fn() }));
jest.mock('../scm/readTree', () => ({ readTreeWithEtag: jest.fn() }));

const mockRegistry = createScmProviderRegistry as jest.Mock;
const mockReadTree = readTreeWithEtag as jest.Mock;

const TTL = 60_000;
const FAILURE_TTL = 10_000;
const DAY = 24 * 60 * 60 * 1000;
const REPO = 'https://github.com/o/r';
const AT_REF = 'https://github.com/o/r/tree/dev';

const OC_YML = 'info:\n  name: My Collection\n  version: 1\n  summary: Hello\n';
const BRUNO_JSON = JSON.stringify({ name: 'Bru Coll', version: '2.0' });

let now: number;
let files: Record<string, string>;
let provider: jest.Mocked<ScmProvider>;
let checkIdentity: jest.Mock;
let reader: jest.Mocked<UrlReaderService>;

function makeProvider(): jest.Mocked<ScmProvider> {
  return {
    type: 'github',
    label: 'GitHub',
    normalizeUrl: jest.fn((url: string) => url.replace(/\/$/, '')),
    parseRepoUrl: jest.fn((url: string) => ({
      owner: 'o',
      repo: 'r',
      ref: url.match(/\/tree\/([^/]+)/)?.[1],
      subpath: '',
    })),
    composeCollectionUrl: jest.fn(),
    repoRootFromUrl: jest.fn(() => REPO),
    resolveDefaultBranch: jest.fn(async () => 'main'),
    composeFileUrl: jest.fn(
      (url: string, ref: string, file: string) => `${url}/blob/${ref}/${file}`,
    ),
    treeExists: jest.fn(async () => true),
    checkTreeIdentity: checkIdentity,
  } as unknown as jest.Mocked<ScmProvider>;
}

function makeReader(): jest.Mocked<UrlReaderService> {
  return {
    readUrl: jest.fn(async (url: string) => {
      const name = url.slice(url.lastIndexOf('/') + 1);
      if (!(name in files)) {
        throw new NotFoundError(`missing ${url}`);
      }
      return { buffer: async () => Buffer.from(files[name]) } as any;
    }),
    readTree: jest.fn(),
    search: jest.fn(),
  } as jest.Mocked<UrlReaderService>;
}

function memoryCache(): jest.Mocked<CacheService> {
  const entries = new Map<string, { value: JsonValue; expiresAt: number }>();
  const cache = {
    get: jest.fn(async (key: string) => {
      const entry = entries.get(key);
      return entry && entry.expiresAt > now ? entry.value : undefined;
    }),
    set: jest.fn(
      async (key: string, value: JsonValue, options?: { ttl?: unknown }) => {
        entries.set(key, {
          value,
          expiresAt: now + (options?.ttl as number),
        });
      },
    ),
    delete: jest.fn(),
    withOptions: jest.fn(),
  };
  return cache as unknown as jest.Mocked<CacheService>;
}

function createProbe(cache: CacheService | null = memoryCache()) {
  return createManifestProbe(
    new ConfigReader({
      bruno: {
        cacheTtlSeconds: TTL / 1000,
        failureTtlSeconds: FAILURE_TTL / 1000,
      },
    }),
    reader,
    mockServices.logger.mock(),
    cache ?? undefined,
  );
}

function identity(commit: string) {
  return { httpEtag: `"${commit}"`, commit };
}

beforeEach(() => {
  jest.resetAllMocks();
  now = 1_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  files = {};
  checkIdentity = jest.fn(
    async (): Promise<TreeIdentityCheck> => ({ status: 'unknown' }),
  );
  provider = makeProvider();
  reader = makeReader();
  mockRegistry.mockReturnValue({ byUrl: () => provider });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('manifest probe', () => {
  it('reads opencollection.yml from the default branch root', async () => {
    files = { 'opencollection.yml': OC_YML, 'bruno.json': BRUNO_JSON };
    const probe = createProbe();

    await expect(probe.probe(`${REPO}/`)).resolves.toEqual({
      format: 'opencollection',
      manifestPath: 'opencollection.yml',
      rootPrefix: '',
      name: 'my-collection',
      title: 'My Collection',
      version: '1',
      description: 'Hello',
    });
    expect(provider.resolveDefaultBranch).toHaveBeenCalledWith(REPO);
    expect(reader.readUrl).toHaveBeenCalledTimes(1);
    expect(reader.readUrl).toHaveBeenCalledWith(
      `${REPO}/blob/main/opencollection.yml`,
    );
    expect(mockReadTree).not.toHaveBeenCalled();
  });

  it('falls back to bruno.json and uses the explicit ref', async () => {
    files = { 'bruno.json': BRUNO_JSON };
    const probe = createProbe();

    await expect(probe.probe(AT_REF)).resolves.toMatchObject({
      format: 'bru',
      manifestPath: 'bruno.json',
      name: 'bru-coll',
      title: 'Bru Coll',
      version: '2.0',
    });
    expect(provider.resolveDefaultBranch).not.toHaveBeenCalled();
    expect(reader.readUrl).toHaveBeenLastCalledWith(
      `${AT_REF}/blob/dev/bruno.json`,
    );
  });

  it('returns null when the tree exists without a root manifest', async () => {
    const probe = createProbe();

    await expect(probe.probe(REPO)).resolves.toBeNull();
    expect(provider.treeExists).toHaveBeenCalledWith(REPO, 'main');
  });

  it('throws NotFoundError when the repo, ref or path does not exist', async () => {
    provider.treeExists.mockResolvedValue(false);
    const probe = createProbe();

    await expect(probe.probe(AT_REF)).rejects.toThrow(NotFoundError);
    await expect(probe.probe(AT_REF)).rejects.toThrow(
      `Repository, ref or path not found: ${AT_REF}`,
    );
    expect(provider.treeExists).toHaveBeenCalledTimes(1);
  });

  it('rethrows read errors other than not-found and caches them', async () => {
    reader.readUrl.mockRejectedValue(new Error('rate limited'));
    const probe = createProbe();

    await expect(probe.probe(REPO)).rejects.toThrow('rate limited');
    await expect(probe.probe(REPO)).rejects.toThrow('rate limited');
    expect(reader.readUrl).toHaveBeenCalledTimes(1);

    now += FAILURE_TTL;
    files = { 'bruno.json': BRUNO_JSON };
    reader.readUrl.mockImplementation(makeReader().readUrl);
    await expect(probe.probe(REPO)).resolves.toMatchObject({ format: 'bru' });
  });

  it('stringifies non-Error failures', async () => {
    reader.readUrl.mockRejectedValue('boom');
    const probe = createProbe();

    await expect(probe.probe(REPO)).rejects.toBe('boom');
    await expect(probe.probe(REPO)).rejects.toThrow('boom');
  });

  it('serves fresh entries from the cache', async () => {
    files = { 'bruno.json': BRUNO_JSON };
    const probe = createProbe();

    const first = await probe.probe(REPO);
    now += TTL - 1;
    await expect(probe.probe(REPO)).resolves.toEqual(first);
    expect(reader.readUrl).toHaveBeenCalledTimes(2);
    expect(checkIdentity).toHaveBeenCalledTimes(1);
  });

  it('caches absent results', async () => {
    const probe = createProbe();

    await probe.probe(REPO);
    await expect(probe.probe(REPO)).resolves.toBeNull();
    expect(provider.treeExists).toHaveBeenCalledTimes(1);
  });

  it('records the identity on the first read and revalidates with it', async () => {
    files = { 'bruno.json': BRUNO_JSON };
    checkIdentity.mockResolvedValueOnce({
      status: 'changed',
      identity: identity('a'),
    });
    const probe = createProbe();

    const first = await probe.probe(REPO);
    expect(checkIdentity).toHaveBeenLastCalledWith(REPO, null);

    now += TTL;
    checkIdentity.mockResolvedValueOnce({ status: 'unchanged' });
    await expect(probe.probe(REPO)).resolves.toEqual(first);
    expect(checkIdentity).toHaveBeenLastCalledWith(REPO, identity('a'));
    expect(reader.readUrl).toHaveBeenCalledTimes(2);

    now += TTL - 1;
    await probe.probe(REPO);
    expect(checkIdentity).toHaveBeenCalledTimes(2);

    now += 1;
    checkIdentity.mockResolvedValueOnce({ status: 'unchanged' });
    await probe.probe(REPO);
    expect(checkIdentity).toHaveBeenLastCalledWith(REPO, identity('a'));
  });

  it('stores a refreshed etag from an unchanged identity check', async () => {
    files = { 'bruno.json': BRUNO_JSON };
    checkIdentity.mockResolvedValueOnce({
      status: 'changed',
      identity: identity('a'),
    });
    const probe = createProbe();
    await probe.probe(REPO);

    now += TTL;
    const refreshed = { httpEtag: '"new"', commit: 'a' };
    checkIdentity.mockResolvedValueOnce({
      status: 'unchanged',
      identity: refreshed,
    });
    await probe.probe(REPO);

    now += TTL;
    await probe.probe(REPO);
    expect(checkIdentity).toHaveBeenLastCalledWith(REPO, refreshed);
  });

  it('re-reads the manifest when the identity changed', async () => {
    files = { 'bruno.json': BRUNO_JSON };
    checkIdentity.mockResolvedValueOnce({
      status: 'changed',
      identity: identity('a'),
    });
    const probe = createProbe();
    await probe.probe(REPO);

    now += TTL;
    files = { 'opencollection.yml': OC_YML };
    checkIdentity.mockResolvedValueOnce({
      status: 'changed',
      identity: identity('b'),
    });
    await expect(probe.probe(REPO)).resolves.toMatchObject({
      format: 'opencollection',
    });

    now += TTL;
    await probe.probe(REPO);
    expect(checkIdentity).toHaveBeenLastCalledWith(REPO, identity('b'));
  });

  it('keeps the previous identity when the check is inconclusive', async () => {
    files = { 'bruno.json': BRUNO_JSON };
    checkIdentity.mockResolvedValueOnce({
      status: 'changed',
      identity: identity('a'),
    });
    const probe = createProbe();
    await probe.probe(REPO);

    now += TTL;
    await probe.probe(REPO);
    expect(reader.readUrl).toHaveBeenCalledTimes(4);

    now += TTL;
    await probe.probe(REPO);
    expect(checkIdentity).toHaveBeenLastCalledWith(REPO, identity('a'));
  });

  it('falls back to a full read when the identity check throws', async () => {
    files = { 'bruno.json': BRUNO_JSON };
    checkIdentity.mockRejectedValue(new Error('offline'));
    const probe = createProbe();

    await expect(probe.probe(REPO)).resolves.toMatchObject({ format: 'bru' });
  });

  it('stringifies non-Error identity check failures', async () => {
    files = { 'bruno.json': BRUNO_JSON };
    checkIdentity.mockRejectedValue('offline');
    const probe = createProbe();

    await expect(probe.probe(REPO)).resolves.toMatchObject({ format: 'bru' });
  });

  it('works with providers that have no identity check', async () => {
    files = { 'bruno.json': BRUNO_JSON };
    delete (provider as Partial<ScmProvider>).checkTreeIdentity;
    const probe = createProbe();

    await probe.probe(REPO);
    now += TTL;
    await expect(probe.probe(REPO)).resolves.toMatchObject({ format: 'bru' });
    expect(reader.readUrl).toHaveBeenCalledTimes(4);
  });

  it('caches the default branch per repo until the ttl expires', async () => {
    const probe = createProbe();

    await probe.probe(REPO);
    await probe.probe(`${REPO}/other`);
    expect(provider.resolveDefaultBranch).toHaveBeenCalledTimes(1);
    expect(provider.repoRootFromUrl).toHaveBeenCalledWith(`${REPO}/other`);

    now += TTL;
    await probe.probe(`${REPO}/third`);
    expect(provider.resolveDefaultBranch).toHaveBeenCalledTimes(2);
  });

  it('serves the stale entry when revalidation fails', async () => {
    files = { 'bruno.json': BRUNO_JSON };
    const probe = createProbe();
    const first = await probe.probe(REPO);

    now += TTL;
    reader.readUrl.mockRejectedValue(new Error('github down'));
    await expect(probe.probe(REPO)).resolves.toEqual(first);

    now += FAILURE_TTL - 1;
    await expect(probe.probe(REPO)).resolves.toEqual(first);
    expect(reader.readUrl).toHaveBeenCalledTimes(3);

    now += 1;
    await expect(probe.probe(REPO)).resolves.toEqual(first);
    expect(reader.readUrl).toHaveBeenCalledTimes(4);
  });

  it('serves a stale absent entry when revalidation fails', async () => {
    const probe = createProbe();
    await probe.probe(REPO);

    now += TTL;
    provider.treeExists.mockRejectedValue(new Error('github down'));
    await expect(probe.probe(REPO)).resolves.toBeNull();
  });

  it('drops the stale entry when the collection disappears', async () => {
    files = { 'bruno.json': BRUNO_JSON };
    const probe = createProbe();
    await probe.probe(REPO);

    now += TTL;
    files = {};
    provider.treeExists.mockResolvedValue(false);
    await expect(probe.probe(REPO)).rejects.toThrow(NotFoundError);
    await expect(probe.probe(REPO)).rejects.toThrow(
      'Repository, ref or path not found',
    );
  });

  it('deduplicates concurrent probes of the same url', async () => {
    files = { 'bruno.json': BRUNO_JSON };
    const probe = createProbe();

    const [a, b] = await Promise.all([
      probe.probe(REPO),
      probe.probe(`${REPO}/`),
    ]);
    expect(a).toBe(b);
    expect(checkIdentity).toHaveBeenCalledTimes(1);

    now += TTL;
    await probe.probe(REPO);
    expect(checkIdentity).toHaveBeenCalledTimes(2);
  });

  it('reads the repository on every call without a cache', async () => {
    files = { 'bruno.json': BRUNO_JSON };
    const probe = createProbe(null);

    await probe.probe(REPO);
    await probe.probe(REPO);
    expect(reader.readUrl).toHaveBeenCalledTimes(4);
    expect(provider.resolveDefaultBranch).toHaveBeenCalledTimes(2);
    expect(checkIdentity).not.toHaveBeenCalled();
  });

  it('stores entries for a day and reads afresh once they are gone', async () => {
    files = { 'bruno.json': BRUNO_JSON };
    checkIdentity.mockResolvedValueOnce({
      status: 'changed',
      identity: identity('a'),
    });
    const cache = memoryCache();
    const probe = createProbe(cache);
    await probe.probe(REPO);
    expect(cache.set).toHaveBeenCalledWith(
      `manifest:${REPO}`,
      expect.objectContaining({ identity: identity('a') }),
      { ttl: DAY },
    );

    now += DAY - 1;
    checkIdentity.mockResolvedValueOnce({ status: 'unchanged' });
    await probe.probe(REPO);
    expect(checkIdentity).toHaveBeenLastCalledWith(REPO, identity('a'));

    now += DAY;
    await probe.probe(REPO);
    expect(checkIdentity).toHaveBeenLastCalledWith(REPO, null);
  });

  it('normalizes urls through the provider', () => {
    const probe = createProbe();
    expect(probe.normalize(`${REPO}/`)).toBe(REPO);
  });

  describe('readCollection', () => {
    const TREE = {
      files: new Map([
        ['nested/bruno.json', BRUNO_JSON],
        ['opencollection.yml', OC_YML],
      ]),
      etag: 'sha1',
    };

    it('reads the whole tree and returns the validators with the snapshot', async () => {
      checkIdentity.mockResolvedValue({
        status: 'changed',
        identity: identity('a'),
      });
      mockReadTree.mockResolvedValue(TREE);
      const probe = createProbe();

      const result = await probe.readCollection(`${REPO}/`);
      expect(result).toMatchObject({
        url: REPO,
        identity: identity('a'),
        treeEtag: 'sha1',
        snapshot: { format: 'opencollection', rootPrefix: '' },
      });
      expect(checkIdentity).toHaveBeenCalledWith(REPO, null);
      expect(mockReadTree).toHaveBeenCalledWith(
        reader,
        REPO,
        expect.anything(),
        undefined,
      );
      expect(reader.readUrl).not.toHaveBeenCalled();
    });

    it('returns a null snapshot when manifests are only in subfolders', async () => {
      mockReadTree.mockResolvedValue({
        files: new Map([['nested/bruno.json', BRUNO_JSON]]),
        etag: 'sha1',
      });
      const probe = createProbe();

      await expect(probe.readCollection(REPO)).resolves.toMatchObject({
        snapshot: null,
      });
    });

    it('reuses the previous read when the identity is unchanged', async () => {
      mockReadTree.mockResolvedValue(TREE);
      const probe = createProbe();
      checkIdentity.mockResolvedValueOnce({
        status: 'changed',
        identity: identity('a'),
      });
      const previous = await probe.readCollection(REPO);

      const refreshed = { httpEtag: '"new"', commit: 'a' };
      checkIdentity.mockResolvedValueOnce({
        status: 'unchanged',
        identity: refreshed,
      });
      await expect(probe.readCollection(REPO, previous)).resolves.toEqual({
        ...previous,
        identity: refreshed,
      });
      expect(checkIdentity).toHaveBeenLastCalledWith(REPO, identity('a'));
      expect(mockReadTree).toHaveBeenCalledTimes(1);
    });

    it('revalidates with the stored tree etag', async () => {
      mockReadTree.mockResolvedValueOnce(TREE);
      const probe = createProbe();
      const previous = await probe.readCollection(REPO);

      mockReadTree.mockRejectedValueOnce(new NotModifiedError());
      await expect(probe.readCollection(REPO, previous)).resolves.toEqual(
        previous,
      );
      expect(mockReadTree).toHaveBeenLastCalledWith(
        reader,
        REPO,
        expect.anything(),
        'sha1',
      );
    });

    it('re-reads the tree when the identity changed', async () => {
      mockReadTree.mockResolvedValueOnce(TREE);
      const probe = createProbe();
      const previous = await probe.readCollection(REPO);

      checkIdentity.mockResolvedValueOnce({
        status: 'changed',
        identity: identity('b'),
      });
      mockReadTree.mockResolvedValueOnce({
        files: new Map([['bruno.json', BRUNO_JSON]]),
        etag: 'sha2',
      });
      await expect(probe.readCollection(REPO, previous)).resolves.toMatchObject(
        {
          identity: identity('b'),
          treeEtag: 'sha2',
          snapshot: { format: 'bru' },
        },
      );
    });

    it('ignores a previous read of another url', async () => {
      mockReadTree.mockResolvedValue(TREE);
      const probe = createProbe();
      const previous = await probe.readCollection(`${REPO}/other`);

      await probe.readCollection(REPO, previous);
      expect(checkIdentity).toHaveBeenLastCalledWith(REPO, null);
      expect(mockReadTree).toHaveBeenLastCalledWith(
        reader,
        REPO,
        expect.anything(),
        undefined,
      );
    });

    it('rethrows NotModified when there is nothing to reuse', async () => {
      mockReadTree.mockRejectedValue(new NotModifiedError('odd'));
      const probe = createProbe();

      await expect(probe.readCollection(REPO)).rejects.toThrow('odd');
    });

    it('rethrows read errors', async () => {
      mockReadTree.mockResolvedValueOnce(TREE);
      const probe = createProbe();
      const previous = await probe.readCollection(REPO);

      mockReadTree.mockRejectedValueOnce(new Error('github down'));
      await expect(probe.readCollection(REPO, previous)).rejects.toThrow(
        'github down',
      );
    });

    it('does not touch the cache', async () => {
      mockReadTree.mockResolvedValue(TREE);
      const cache = memoryCache();
      const probe = createProbe(cache);

      await probe.readCollection(REPO);
      expect(cache.get).not.toHaveBeenCalled();
      expect(cache.set).not.toHaveBeenCalled();
    });
  });
});
