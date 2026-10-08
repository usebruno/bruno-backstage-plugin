import { ConfigReader } from '@backstage/config';
import {
  getBitbucketCloudDefaultBranch,
  ScmIntegrations,
} from '@backstage/integration';
import { JsonObject } from '@backstage/types';
import { createBitbucketCloudScmProvider } from './bitbucketCloud';

jest.mock('@backstage/integration', () => ({
  ...jest.requireActual('@backstage/integration'),
  getBitbucketCloudDefaultBranch: jest.fn(),
}));

const mockDefaultBranch = getBitbucketCloudDefaultBranch as jest.Mock;

function setup(bitbucketCloud: JsonObject[] = []) {
  const integrations = ScmIntegrations.fromConfig(
    new ConfigReader({ integrations: { bitbucketCloud } }),
  );
  const fetchMock = jest.spyOn(global, 'fetch');
  return {
    provider: createBitbucketCloudScmProvider(integrations),
    integrations,
    fetchMock,
  };
}

function respond(status: number, body: unknown = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: `status ${status}`,
    json: async () => body,
  } as Response;
}

afterEach(() => jest.restoreAllMocks());

describe('createBitbucketCloudScmProvider', () => {
  const { provider } = setup();

  it('parses repo and src URLs', () => {
    expect(provider.parseRepoUrl('https://bitbucket.org/w/r')).toEqual({
      owner: 'w',
      repo: 'r',
      subpath: '',
    });
    expect(
      provider.parseRepoUrl('https://bitbucket.org/w/r/src/dev/a/b'),
    ).toEqual({ owner: 'w', repo: 'r', ref: 'dev', subpath: 'a/b' });
    expect(() => provider.parseRepoUrl('https://bitbucket.org/w')).toThrow(
      'Expected <workspace>/<repo>',
    );
  });

  it('composes collection and file URLs', () => {
    expect(
      provider.composeCollectionUrl(
        'https://bitbucket.org/w/r',
        'pets',
        'main',
      ),
    ).toBe('https://bitbucket.org/w/r/src/main/pets');
    expect(
      provider.composeFileUrl(
        'https://bitbucket.org/w/r/src/dev/pets',
        'dev',
        'bruno.json',
      ),
    ).toBe('https://bitbucket.org/w/r/src/dev/pets/bruno.json');
    expect(() =>
      provider.composeFileUrl('https://bitbucket.org/w/r', 'a/b', 'x'),
    ).toThrow('Bitbucket Cloud ref "a/b" contains a slash');
  });

  it('reduces any URL to its repo root', () => {
    expect(
      provider.repoRootFromUrl('https://bitbucket.org/w/r/src/main/x'),
    ).toBe('https://bitbucket.org/w/r');
  });
});

describe('resolveDefaultBranch', () => {
  it('reads the main branch with the integration credentials', async () => {
    const { provider, integrations } = setup([
      { host: 'bitbucket.org', username: 'u', appPassword: 'p' },
    ]);
    mockDefaultBranch.mockResolvedValue('trunk');
    await expect(
      provider.resolveDefaultBranch('https://bitbucket.org/w/r'),
    ).resolves.toBe('trunk');
    expect(mockDefaultBranch).toHaveBeenCalledWith(
      'https://bitbucket.org/w/r',
      integrations.bitbucketCloud.byHost('bitbucket.org')!.config,
    );
  });

  it('explains a host with no integration', async () => {
    const { provider } = setup();
    await expect(
      provider.resolveDefaultBranch('https://bitbucket.acme.io/w/r'),
    ).rejects.toThrow(
      'No Bitbucket Cloud integration is configured for bitbucket.acme.io',
    );
  });
});

describe('treeExists', () => {
  it('lists the encoded subpath at the ref with credentials', async () => {
    const { provider, fetchMock } = setup([
      { host: 'bitbucket.org', username: 'u', appPassword: 'p' },
    ]);
    fetchMock.mockResolvedValue(respond(200));
    await expect(
      provider.treeExists('https://bitbucket.org/w/r/src/dev/my%20pets', 'dev'),
    ).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.bitbucket.org/2.0/repositories/w/r/src/dev/my%20pets/?pagelen=1',
      {
        headers: {
          Authorization: `Basic ${Buffer.from('u:p').toString('base64')}`,
        },
        signal: expect.any(AbortSignal),
      },
    );
  });

  it('lists the repo root anonymously', async () => {
    const { provider, fetchMock } = setup();
    fetchMock.mockResolvedValue(respond(200));
    await provider.treeExists('https://bitbucket.org/w/r', 'main');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.bitbucket.org/2.0/repositories/w/r/src/main/?pagelen=1',
      { headers: {}, signal: expect.any(AbortSignal) },
    );
  });

  it('reports a 404 as missing and throws on anything else', async () => {
    const { provider, fetchMock } = setup();
    fetchMock.mockResolvedValueOnce(respond(404));
    await expect(
      provider.treeExists('https://bitbucket.org/w/r', 'main'),
    ).resolves.toBe(false);
    fetchMock.mockResolvedValueOnce(respond(401));
    await expect(
      provider.treeExists('https://bitbucket.org/w/r/src/main/x', 'main'),
    ).rejects.toThrow('Could not check w/r@main/x: 401 status 401');
  });
});
