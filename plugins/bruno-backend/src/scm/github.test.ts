import { ConfigReader } from '@backstage/config';
import { ScmIntegrations } from '@backstage/integration';
import { JsonObject } from '@backstage/types';
import {
  conditionalGetJson,
  createGithubScmProvider,
  firstCommitSha,
} from './github';
import { Commit } from './types';
import { respond } from './testUtils';

function createProvider(github: JsonObject[] = []) {
  return createGithubScmProvider(
    ScmIntegrations.fromConfig(new ConfigReader({ integrations: { github } })),
  );
}

function setup(github: JsonObject[] = []) {
  const fetchMock = jest
    .spyOn(global, 'fetch')
    .mockRejectedValue(new Error('unmocked fetch'));
  return { provider: createProvider(github), fetchMock };
}

const requestHeaders = (fetchMock: jest.SpyInstance, call = 0) =>
  (fetchMock.mock.calls[call][1] as RequestInit).headers as Record<
    string,
    string
  >;

const requestUrl = (fetchMock: jest.SpyInstance, call = 0) =>
  new URL(fetchMock.mock.calls[call][0] as string);

afterEach(() => jest.restoreAllMocks());

describe('createGithubScmProvider', () => {
  const provider = createProvider();

  it('parses repo and tree URLs', () => {
    expect(provider.parseRepoUrl('https://github.com/o/r')).toEqual({
      owner: 'o',
      repo: 'r',
      subpath: '',
    });
    expect(
      provider.parseRepoUrl('https://github.com/o/r/tree/main/a/b'),
    ).toEqual({ owner: 'o', repo: 'r', ref: 'main', subpath: 'a/b' });
    expect(provider.parseRepoUrl('https://github.com/o/r/tree')).toEqual({
      owner: 'o',
      repo: 'r',
      subpath: '',
    });
    expect(() => provider.parseRepoUrl('https://github.com/o')).toThrow(
      'Unsupported GitHub URL: https://github.com/o',
    );
  });

  it('composes collection and blob file URLs', () => {
    expect(
      provider.composeCollectionUrl('https://github.com/o/r', 'pets', 'main'),
    ).toBe('https://github.com/o/r/tree/main/pets');
    expect(
      provider.composeCollectionUrl(
        'https://github.com/o/r/tree/dev/api',
        'pets',
        'dev',
      ),
    ).toBe('https://github.com/o/r/tree/dev/api/pets');
    expect(
      provider.composeCollectionUrl('https://github.com/o/r', '', 'a/b'),
    ).toBe('https://github.com/o/r');
    expect(
      provider.composeFileUrl(
        'https://github.com/o/r/tree/dev/pets',
        'dev',
        'bruno.json',
      ),
    ).toBe('https://github.com/o/r/blob/dev/pets/bruno.json');
    expect(
      provider.composeFileUrl('https://github.com/o/r', 'main', 'bruno.json'),
    ).toBe('https://github.com/o/r/blob/main/bruno.json');
  });

  it('rejects a multi-segment ref', () => {
    expect(() =>
      provider.composeFileUrl('https://github.com/o/r', 'a/b', 'bruno.json'),
    ).toThrow('contains a slash');
    expect(() =>
      provider.composeCollectionUrl('https://github.com/o/r', 'pets', 'a/b'),
    ).toThrow('GitHub ref "a/b" contains a slash');
  });

  it('reduces any URL to its repo root', () => {
    expect(
      provider.repoRootFromUrl('https://github.com/o/r/tree/main/a/b'),
    ).toBe('https://github.com/o/r');
    expect(provider.repoRootFromUrl('https://github.com/o')).toBe(
      'https://github.com/o',
    );
    expect(provider.repoRootFromUrl('not a url')).toBe('not a url');
  });
});

describe('resolveDefaultBranch', () => {
  it('reads the repo from the integration api with its credentials', async () => {
    const { provider, fetchMock } = setup([
      {
        host: 'ghe.acme.io',
        apiBaseUrl: 'https://ghe.acme.io/api/v3',
        token: 'secret',
      },
    ]);
    fetchMock.mockResolvedValue(respond(200, { default_branch: 'trunk' }));
    await expect(
      provider.resolveDefaultBranch('https://ghe.acme.io/o/r/tree/x/y'),
    ).resolves.toBe('trunk');
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://ghe.acme.io/api/v3/repos/o/r',
    );
    const headers = requestHeaders(fetchMock);
    expect(headers).toMatchObject({
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
    });
    expect(Object.values(headers).join(' ')).toContain('secret');
    expect(headers).not.toHaveProperty('if-none-match');
  });

  it('falls back to the public api and no credentials for an unknown host', async () => {
    const { provider, fetchMock } = setup();
    fetchMock.mockResolvedValue(respond(200, { default_branch: 'main' }));
    await provider.resolveDefaultBranch('https://git.acme.io/o/r');
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.github.com/repos/o/r');
    expect(requestHeaders(fetchMock)).toEqual({
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
    });
  });

  it('fails on an error status or a missing branch', async () => {
    const { provider, fetchMock } = setup();
    fetchMock.mockResolvedValueOnce(respond(404));
    await expect(
      provider.resolveDefaultBranch('https://github.com/o/r'),
    ).rejects.toThrow('Could not resolve the default branch of o/r: 404');
    fetchMock.mockResolvedValueOnce(respond(304));
    await expect(
      provider.resolveDefaultBranch('https://github.com/o/r'),
    ).rejects.toThrow(
      'Could not resolve the default branch of o/r: not-modified',
    );
    fetchMock.mockResolvedValueOnce(respond(200, { default_branch: '' }));
    await expect(
      provider.resolveDefaultBranch('https://github.com/o/r'),
    ).rejects.toThrow('GitHub reported no default branch for o/r');
  });
});

describe('treeExists', () => {
  it('reads the contents api at the ref', async () => {
    const { provider, fetchMock } = setup();
    fetchMock.mockResolvedValue(respond(200, []));
    await expect(
      provider.treeExists('https://github.com/o/r/tree/dev/pets', 'dev'),
    ).resolves.toBe(true);
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.github.com/repos/o/r/contents/pets?ref=dev',
    );
  });

  it('omits the path at the repo root', async () => {
    const { provider, fetchMock } = setup();
    fetchMock.mockResolvedValue(respond(200, []));
    await provider.treeExists('https://github.com/o/r', 'main');
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.github.com/repos/o/r/contents?ref=main',
    );
  });

  it('reports a 404 as missing and throws on anything else', async () => {
    const { provider, fetchMock } = setup();
    fetchMock.mockResolvedValueOnce(respond(404));
    await expect(
      provider.treeExists('https://github.com/o/r', 'main'),
    ).resolves.toBe(false);
    fetchMock.mockResolvedValueOnce(respond(500));
    await expect(
      provider.treeExists('https://github.com/o/r/tree/main/x', 'main'),
    ).rejects.toThrow('Could not check o/r@main/x: 500 status 500');
    fetchMock.mockResolvedValueOnce(respond(304));
    await expect(
      provider.treeExists('https://github.com/o/r', 'main'),
    ).rejects.toThrow('Could not check o/r@main/: not-modified');
  });
});

describe('checkTreeIdentity', () => {
  const url = 'https://github.com/o/r/tree/dev/my%20pets';
  const cached = { httpEtag: 'W/"old"', commit: 'abc' };

  it('asks for the latest commit at the ref and path with the cached etag', async () => {
    const { provider, fetchMock } = setup();
    fetchMock.mockResolvedValue(respond(304));
    await expect(provider.checkTreeIdentity!(url, cached)).resolves.toEqual({
      status: 'unchanged',
    });
    const endpoint = requestUrl(fetchMock);
    expect(endpoint.pathname).toBe('/repos/o/r/commits');
    expect(endpoint.searchParams.get('per_page')).toBe('1');
    expect(endpoint.searchParams.get('sha')).toBe('dev');
    expect(endpoint.searchParams.get('path')).toBe('my pets');
    expect(requestHeaders(fetchMock)['if-none-match']).toBe('W/"old"');
  });

  it('omits the ref, path and etag when there are none', async () => {
    const { provider, fetchMock } = setup();
    fetchMock.mockResolvedValue(respond(200, [{ sha: 'abc' }]));
    await provider.checkTreeIdentity!('https://github.com/o/r', null);
    const endpoint = requestUrl(fetchMock);
    expect(endpoint.searchParams.has('sha')).toBe(false);
    expect(endpoint.searchParams.has('path')).toBe(false);
    expect(requestHeaders(fetchMock)).not.toHaveProperty('if-none-match');
  });

  it('is unknown on a failure or without a commit', async () => {
    const { provider, fetchMock } = setup();
    fetchMock.mockResolvedValueOnce(respond(500));
    await expect(provider.checkTreeIdentity!(url, cached)).resolves.toEqual({
      status: 'unknown',
    });
    fetchMock.mockResolvedValueOnce(respond(200, []));
    await expect(provider.checkTreeIdentity!(url, cached)).resolves.toEqual({
      status: 'unknown',
    });
  });

  it('is unchanged for the same commit and changed for a new one', async () => {
    const { provider, fetchMock } = setup();
    fetchMock.mockResolvedValueOnce(
      respond(200, [{ sha: 'abc' }], { etag: 'W/"new"' }),
    );
    await expect(provider.checkTreeIdentity!(url, cached)).resolves.toEqual({
      status: 'unchanged',
      identity: { httpEtag: 'W/"new"', commit: 'abc' },
    });
    fetchMock.mockResolvedValueOnce(respond(200, [{ sha: 'def' }]));
    await expect(provider.checkTreeIdentity!(url, cached)).resolves.toEqual({
      status: 'changed',
      identity: { httpEtag: null, commit: 'def' },
    });
  });
});

describe('conditionalGetJson', () => {
  const args = { url: 'https://api.github.com/x', headers: { a: 'b' } };

  it('reports not-modified for a 304', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(respond(304));
    await expect(
      conditionalGetJson({ ...args, ifNoneMatch: 'W/"e"' }),
    ).resolves.toEqual({ kind: 'not-modified' });
  });

  it('reports a non-ok status and message', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(respond(403));
    await expect(
      conditionalGetJson({ ...args, ifNoneMatch: null }),
    ).resolves.toEqual({
      kind: 'failed',
      message: '403 status 403',
      status: 403,
    });
  });

  it('returns the etag and body when ok', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(respond(200, [{ sha: 'abc' }], { etag: 'W/"e"' }));
    await expect(
      conditionalGetJson({ ...args, ifNoneMatch: 'W/"old"' }),
    ).resolves.toEqual({
      kind: 'ok',
      httpEtag: 'W/"e"',
      body: [{ sha: 'abc' }],
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.github.com/x',
      expect.objectContaining({
        method: 'GET',
        headers: { a: 'b', 'if-none-match': 'W/"old"' },
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it('reports a thrown request or a timeout as failed', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValueOnce(new Error('offline'));
    await expect(
      conditionalGetJson({ ...args, ifNoneMatch: null }),
    ).resolves.toEqual({ kind: 'failed', message: 'offline' });

    jest
      .spyOn(global, 'fetch')
      .mockImplementationOnce(
        (_input, init) =>
          new Promise((_resolve, reject) =>
            init?.signal?.addEventListener('abort', () =>
              reject(init.signal!.reason),
            ),
          ),
      );
    const result = await conditionalGetJson({
      ...args,
      ifNoneMatch: null,
      timeoutMs: 1,
    });
    expect(result.kind).toBe('failed');
  });
});

describe('firstCommitSha', () => {
  it('returns the first sha or null', () => {
    expect(firstCommitSha([{ sha: 'abc' }, { sha: 'def' }])).toBe('abc');
    expect(firstCommitSha([])).toBeNull();
    expect(firstCommitSha({} as unknown as Commit[])).toBeNull();
    expect(firstCommitSha([{ sha: '' }])).toBeNull();
    expect(firstCommitSha([{ sha: 5 } as unknown as Commit])).toBeNull();
  });
});
