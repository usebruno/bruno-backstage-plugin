import { ConfigReader } from '@backstage/config';
import { ScmIntegrations } from '@backstage/integration';
import { JsonObject } from '@backstage/types';
import { createGitlabScmProvider, stripInstanceRelativePath } from './gitlab';

function setup(gitlab: JsonObject[] = []) {
  const integrations = ScmIntegrations.fromConfig(
    new ConfigReader({ integrations: { gitlab } }),
  );
  const fetchMock = jest.spyOn(global, 'fetch');
  return { provider: createGitlabScmProvider(integrations), fetchMock };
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

describe('createGitlabScmProvider', () => {
  const { provider } = setup();

  it('parses project, nested group and tree URLs', () => {
    expect(provider.parseRepoUrl('https://gitlab.com/g/r')).toEqual({
      owner: 'g',
      repo: 'r',
      subpath: '',
    });
    expect(
      provider.parseRepoUrl('https://gitlab.com/g/sub/r/-/tree/main/a/b'),
    ).toEqual({ owner: 'g/sub', repo: 'r', ref: 'main', subpath: 'a/b' });
    expect(provider.parseRepoUrl('https://gitlab.com/g/r/-/tree')).toEqual({
      owner: 'g',
      repo: 'r',
      subpath: '',
    });
  });

  it('rejects URLs it cannot read', () => {
    expect(() => provider.parseRepoUrl('https://gitlab.com/g')).toThrow(
      'Expected at least <group>/<project>',
    );
    expect(() =>
      provider.parseRepoUrl('https://gitlab.com/g/r/-/blob/main/x'),
    ).toThrow('got /-/blob/');
    expect(() => provider.parseRepoUrl('https://gitlab.com/g/r/-')).toThrow(
      'got /-//',
    );
  });

  it('composes collection and file URLs', () => {
    expect(
      provider.composeCollectionUrl('https://gitlab.com/g/s/r', 'pets', 'main'),
    ).toBe('https://gitlab.com/g/s/r/-/tree/main/pets');
    expect(
      provider.composeCollectionUrl('https://gitlab.com/g/r', '', 'main'),
    ).toBe('https://gitlab.com/g/r');
    expect(
      provider.composeFileUrl(
        'https://gitlab.com/g/s/r/-/tree/dev/pets',
        'dev',
        'bruno.json',
      ),
    ).toBe('https://gitlab.com/g/s/r/-/blob/dev/pets/bruno.json');
    expect(() =>
      provider.composeFileUrl('https://gitlab.com/g/r', 'a/b', 'bruno.json'),
    ).toThrow('contains a slash');
  });

  it('reduces any URL to its project root', () => {
    expect(
      provider.repoRootFromUrl('https://gitlab.com/g/s/r/-/tree/main/x'),
    ).toBe('https://gitlab.com/g/s/r');
    expect(provider.repoRootFromUrl('https://gitlab.com/g')).toBe(
      'https://gitlab.com/g',
    );
    expect(provider.repoRootFromUrl('not a url')).toBe('not a url');
  });

  it('normalizes path-style URLs', () => {
    expect(provider.normalizeUrl(' https://GitLab.com/g/r/?x=1#y ')).toBe(
      'https://gitlab.com/g/r',
    );
  });
});

describe('resolveDefaultBranch', () => {
  it('reads the project with the integration token', async () => {
    const { provider, fetchMock } = setup([
      { host: 'gitlab.com', token: 'secret' },
    ]);
    fetchMock.mockResolvedValue(respond(200, { default_branch: 'trunk' }));
    await expect(
      provider.resolveDefaultBranch('https://gitlab.com/g/s/r'),
    ).resolves.toBe('trunk');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://gitlab.com/api/v4/projects/g%2Fs%2Fr',
      expect.objectContaining({
        headers: { Authorization: 'Bearer secret' },
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it('strips the instance path of a self-hosted GitLab', async () => {
    const { provider, fetchMock } = setup([
      {
        host: 'git.acme.io',
        apiBaseUrl: 'https://git.acme.io/gitlab/api/v4',
        baseUrl: 'https://git.acme.io/gitlab',
      },
    ]);
    fetchMock.mockResolvedValue(respond(200, { default_branch: 'main' }));
    await provider.resolveDefaultBranch('https://git.acme.io/gitlab/g/r');
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://git.acme.io/gitlab/api/v4/projects/g%2Fr',
    );
  });

  it('fails on an error status or a missing branch', async () => {
    const { provider, fetchMock } = setup();
    fetchMock.mockResolvedValueOnce(respond(404));
    await expect(
      provider.resolveDefaultBranch('https://gitlab.com/g/r'),
    ).rejects.toThrow('Could not resolve the default branch of g/r: 404');
    fetchMock.mockResolvedValueOnce(respond(200, {}));
    await expect(
      provider.resolveDefaultBranch('https://gitlab.com/g/r'),
    ).rejects.toThrow('GitLab reported no default branch for g/r');
  });

  it('explains a host with no integration', async () => {
    const { provider } = setup();
    await expect(
      provider.resolveDefaultBranch('https://gitlab.acme.io/g/r'),
    ).rejects.toThrow('No GitLab integration is configured for gitlab.acme.io');
  });
});

describe('treeExists', () => {
  it('lists the decoded subpath at the ref', async () => {
    const { provider, fetchMock } = setup();
    fetchMock.mockResolvedValue(respond(200, []));
    await expect(
      provider.treeExists('https://gitlab.com/g/r/-/tree/dev/my%20pets', 'dev'),
    ).resolves.toBe(true);
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://gitlab.com/api/v4/projects/g%2Fr/repository/tree?ref=dev&per_page=1&path=my+pets',
    );
  });

  it('omits the path at the project root', async () => {
    const { provider, fetchMock } = setup();
    fetchMock.mockResolvedValue(respond(200, []));
    await provider.treeExists('https://gitlab.com/g/r', 'main');
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://gitlab.com/api/v4/projects/g%2Fr/repository/tree?ref=main&per_page=1',
    );
  });

  it('reports a 404 as missing and throws on anything else', async () => {
    const { provider, fetchMock } = setup();
    fetchMock.mockResolvedValueOnce(respond(404));
    await expect(
      provider.treeExists('https://gitlab.com/g/r', 'main'),
    ).resolves.toBe(false);
    fetchMock.mockResolvedValueOnce(respond(500));
    await expect(
      provider.treeExists('https://gitlab.com/g/r/-/tree/main/x', 'main'),
    ).rejects.toThrow('Could not check g/r@main/x: 500 status 500');
  });
});

describe('stripInstanceRelativePath', () => {
  it('drops only a leading instance prefix', () => {
    expect(stripInstanceRelativePath('g/r', '')).toBe('g/r');
    expect(stripInstanceRelativePath('gitlab/g/r', '/gitlab')).toBe('g/r');
    expect(stripInstanceRelativePath('g/r', '/gitlab')).toBe('g/r');
  });
});
