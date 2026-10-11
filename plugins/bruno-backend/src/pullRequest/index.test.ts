import { ConfigReader } from '@backstage/config';
import { ScmIntegrations } from '@backstage/integration';
import { mockServices } from '@backstage/backend-test-utils';
import { createPullRequestService, OpenPullRequestInput } from '.';
import { fakeFetch, Route } from './testUtils';

const input: OpenPullRequestInput = {
  collectionUrl: 'https://github.com/o/r/tree/main/pets',
  token: 'secret',
  name: 'pets',
  filename: 'catalog-info.yaml',
  content: 'kind: Bruno\n',
  title: 'Add pets',
  description: 'Body',
};

const GH = 'https://api.github.com/repos/o/r';

const githubHappyPath = (): Record<string, Route> => ({
  [`GET ${GH}`]: { status: 200, body: { default_branch: 'main' } },
  [`GET ${GH}/git/ref/heads/main`]: {
    status: 200,
    body: { object: { sha: 'base' } },
  },
  [`GET ${GH}/git/commits/base`]: {
    status: 200,
    body: { tree: { sha: 'tree' } },
  },
  [`POST ${GH}/git/trees`]: { status: 201, body: { sha: 'newtree' } },
  [`POST ${GH}/git/commits`]: { status: 201, body: { sha: 'commit' } },
  [`POST ${GH}/git/refs`]: { status: 201, body: {} },
  [`POST ${GH}/pulls`]: {
    status: 201,
    body: { html_url: 'https://github.com/o/r/pull/7', number: 7 },
  },
});

const setup = (
  routes: Record<string, Route>,
  patterns: Array<[RegExp, Route]> = [],
  config: object = {},
) => {
  const fetch = fakeFetch(routes, patterns);
  const logger = mockServices.logger.mock();
  const service = createPullRequestService({
    integrations: ScmIntegrations.fromConfig(new ConfigReader(config)),
    logger,
    fetch,
  });
  return { fetch, logger, service };
};

type FetchCall = [string, { body: string; headers: Record<string, string> }];

const findCall = (fetch: jest.Mock, matches: (url: string) => boolean) =>
  (fetch.mock.calls as FetchCall[]).find(([url]) => matches(url))!;

const calls = (fetch: jest.Mock) =>
  fetch.mock.calls.map(([url, init]) => `${init?.method} ${url}`);

describe('createPullRequestService', () => {
  it('commits the file to a new branch and opens the pull request', async () => {
    const { fetch, service } = setup(githubHappyPath());
    const result = await service.open(input);
    expect(result).toEqual({
      provider: 'github',
      link: 'https://github.com/o/r/pull/7',
      number: 7,
      branch: expect.stringMatching(/^bruno\/add-pets-[0-9a-f]{8}$/),
      baseBranch: 'main',
      path: 'pets/catalog-info.yaml',
      location: 'https://github.com/o/r/blob/main/pets/catalog-info.yaml',
    });
    const [, tree] = findCall(fetch, url => url === `${GH}/git/trees`);
    expect(JSON.parse(tree.body)).toEqual({
      base_tree: 'tree',
      tree: [
        {
          path: 'pets/catalog-info.yaml',
          mode: '100644',
          type: 'blob',
          content: 'kind: Bruno\n',
        },
      ],
    });
    expect(tree.headers.authorization).toBe('Bearer secret');
  });

  it('rejects a file that already exists on the default branch', async () => {
    const { service, fetch } = setup({
      ...githubHappyPath(),
      [`GET ${GH}/contents/pets/catalog-info.yaml?ref=base`]: {
        status: 200,
        body: {},
      },
    });
    await expect(service.open(input)).rejects.toMatchObject({
      name: 'ConflictError',
      message: expect.stringContaining('pets/catalog-info.yaml already exists'),
    });
    expect(calls(fetch)).not.toContain(`POST ${GH}/git/trees`);
  });

  it('reports a missing default branch', async () => {
    const routes = githubHappyPath();
    delete routes[`GET ${GH}/git/ref/heads/main`];
    const { service } = setup(routes);
    await expect(service.open(input)).rejects.toMatchObject({
      name: 'NotFoundError',
    });
  });

  it('deletes the branch when the pull request is refused', async () => {
    const { service, fetch } = setup({
      ...githubHappyPath(),
      [`POST ${GH}/pulls`]: { status: 422, body: { message: 'protected' } },
    });
    await expect(service.open(input)).rejects.toMatchObject({
      name: 'ConflictError',
    });
    expect(
      calls(fetch).some(c =>
        c.startsWith(`DELETE ${GH}/git/refs/heads/bruno/add-pets-`),
      ),
    ).toBe(true);
  });

  it('logs when the branch cleanup also fails', async () => {
    const { service, logger } = setup({
      ...githubHappyPath(),
      [`POST ${GH}/pulls`]: { status: 500 },
    });
    await expect(service.open(input)).rejects.toThrow();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('Could not delete branch'),
      expect.anything(),
    );
  });

  it('creates the file at the repository root for a root collection url', async () => {
    const { service } = setup(githubHappyPath());
    await expect(
      service.open({ ...input, collectionUrl: 'https://github.com/o/r' }),
    ).resolves.toMatchObject({
      path: 'catalog-info.yaml',
      location: 'https://github.com/o/r/blob/main/catalog-info.yaml',
    });
  });

  it('decodes the collection folder and encodes the location', async () => {
    const { service, fetch } = setup(githubHappyPath());
    const result = await service.open({
      ...input,
      collectionUrl:
        'https://github.com/o/r/tree/main/collections/Orders%20API',
    });
    expect(result).toMatchObject({
      path: 'collections/Orders API/catalog-info.yaml',
      location:
        'https://github.com/o/r/blob/main/collections/Orders%20API/catalog-info.yaml',
    });
    const [, tree] = findCall(fetch, url => url === `${GH}/git/trees`);
    expect(JSON.parse(tree.body).tree[0].path).toBe(
      'collections/Orders API/catalog-info.yaml',
    );
  });

  it('rejects a host type without pull request support', async () => {
    const { service } = setup({});
    await expect(
      service.open({
        ...input,
        collectionUrl: 'https://dev.azure.com/org/project/_git/repo',
      }),
    ).rejects.toMatchObject({
      name: 'InputError',
      message: expect.stringContaining(
        'only be opened on GitHub, GitLab and Bitbucket Cloud',
      ),
    });
  });

  it('rejects a host without an integration', async () => {
    const { service } = setup({});
    await expect(
      service.open({ ...input, collectionUrl: 'https://example.com/o/r' }),
    ).rejects.toMatchObject({ name: 'InputError' });
  });

  it('opens a GitLab merge request in the collection folder', async () => {
    const GL = 'https://gitlab.com/api/v4/projects/group%2Fsub%2Frepo';
    const { service, fetch } = setup({
      [`GET ${GL}`]: { status: 200, body: { default_branch: 'main' } },
      [`GET ${GL}/repository/branches/main`]: {
        status: 200,
        body: { commit: { id: 'base' } },
      },
      [`POST ${GL}/repository/commits`]: { status: 201, body: {} },
      [`POST ${GL}/merge_requests`]: {
        status: 201,
        body: {
          web_url: 'https://gitlab.com/group/sub/repo/-/merge_requests/3',
          iid: 3,
        },
      },
    });
    const result = await service.open({
      ...input,
      collectionUrl: 'https://gitlab.com/group/sub/repo/-/tree/main/pets',
    });
    expect(result).toMatchObject({
      provider: 'gitlab',
      number: 3,
      path: 'pets/catalog-info.yaml',
      location:
        'https://gitlab.com/group/sub/repo/-/blob/main/pets/catalog-info.yaml',
    });
    const [, commit] = findCall(fetch, url =>
      url.endsWith('/repository/commits'),
    );
    expect(JSON.parse(commit.body)).toMatchObject({
      start_sha: 'base',
      actions: [{ action: 'create', file_path: 'pets/catalog-info.yaml' }],
    });
  });

  it('opens a Bitbucket Cloud pull request in the collection folder', async () => {
    const BB = 'https://api.bitbucket.org/2.0/repositories/ws/repo';
    const { service } = setup({
      [`GET ${BB}`]: { status: 200, body: { mainbranch: { name: 'main' } } },
      [`GET ${BB}/refs/branches/main`]: {
        status: 200,
        body: { target: { hash: 'base' } },
      },
      [`POST ${BB}/src`]: { status: 201 },
      [`POST ${BB}/pullrequests`]: {
        status: 201,
        body: {
          id: 9,
          links: {
            html: { href: 'https://bitbucket.org/ws/repo/pull-requests/9' },
          },
        },
      },
    });
    await expect(
      service.open({
        ...input,
        collectionUrl: 'https://bitbucket.org/ws/repo/src/main/pets',
      }),
    ).resolves.toMatchObject({
      provider: 'bitbucketCloud',
      number: 9,
      path: 'pets/catalog-info.yaml',
      location: 'https://bitbucket.org/ws/repo/src/main/pets/catalog-info.yaml',
    });
  });

  it('rejects a branch name that is already taken', async () => {
    const { service, fetch } = setup(githubHappyPath(), [
      [
        /^GET https:\/\/api\.github\.com\/repos\/o\/r\/git\/ref\/heads\/bruno\/add-pets-/,
        { status: 200, body: { object: { sha: 'taken' } } },
      ],
    ]);
    await expect(service.open(input)).rejects.toMatchObject({
      name: 'ConflictError',
      message: expect.stringContaining('already exists on GitHub'),
    });
    expect(calls(fetch)).not.toContain(`POST ${GH}/git/trees`);
  });

  it('rejects a url that does not name a repository', async () => {
    const { service } = setup({});
    await expect(
      service.open({ ...input, collectionUrl: 'https://github.com/o' }),
    ).rejects.toMatchObject({ name: 'InputError' });
  });

  it('rejects a GitHub Enterprise host without an apiBaseUrl', async () => {
    const { service } = setup({}, [], {
      integrations: { github: [{ host: 'ghe.example.com' }] },
    });
    await expect(
      service.open({
        ...input,
        collectionUrl: 'https://ghe.example.com/o/r/tree/main/pets',
      }),
    ).rejects.toMatchObject({
      name: 'InputError',
      message: expect.stringContaining('has no `apiBaseUrl`'),
    });
  });

  it('opens the pull request without a location when it cannot be composed', async () => {
    const routes = githubHappyPath();
    routes[`GET ${GH}`] = {
      status: 200,
      body: { default_branch: 'release/1' },
    };
    routes[`GET ${GH}/git/ref/heads/release/1`] =
      routes[`GET ${GH}/git/ref/heads/main`];
    const { service, logger } = setup(routes);
    const result = await service.open(input);
    expect(result.baseBranch).toBe('release/1');
    expect(result.location).toBeUndefined();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('Could not compose the catalog location'),
      expect.anything(),
    );
  });

  it('uses the global fetch by default', async () => {
    const globalFetch = jest
      .spyOn(global, 'fetch')
      .mockImplementation(fakeFetch({}) as unknown as typeof fetch);
    const service = createPullRequestService({
      integrations: ScmIntegrations.fromConfig(new ConfigReader({})),
      logger: mockServices.logger.mock(),
    });
    await expect(service.open(input)).rejects.toMatchObject({
      name: 'NotFoundError',
    });
    expect(globalFetch).toHaveBeenCalledWith(GH, expect.anything());
    globalFetch.mockRestore();
  });
});
