import { createBitbucketCloudPullRequestHost } from './bitbucketCloud';
import { fakeFetch, Route } from './testUtils';

const BASE = 'https://api.bitbucket.org/2.0/repositories/ws/repo';

const host = (routes: Record<string, Route>) => {
  const fetch = fakeFetch(routes);
  return {
    fetch,
    host: createBitbucketCloudPullRequestHost({
      fetch,
      apiBaseUrl: 'https://api.bitbucket.org/2.0/',
      workspace: 'ws',
      repo: 'repo',
      token: 'secret',
    }),
  };
};

describe('createBitbucketCloudPullRequestHost', () => {
  it('rejects an empty repository', async () => {
    const { host: bitbucket } = host({
      [`GET ${BASE}`]: { status: 200, body: {} },
    });
    await expect(bitbucket.defaultBranch()).rejects.toThrow(
      'Bitbucket repository ws/repo is empty.',
    );
  });

  it('checks whether a file exists', async () => {
    const { host: bitbucket } = host({
      [`GET ${BASE}/src/c1/a/b.yaml?format=meta`]: { status: 200, body: {} },
    });
    await expect(bitbucket.fileExists('c1', 'a/b.yaml')).resolves.toBe(true);
    await expect(bitbucket.fileExists('c1', 'x.yaml')).resolves.toBe(false);
  });

  it('commits the file with a multipart form', async () => {
    const { host: bitbucket, fetch } = host({
      [`POST ${BASE}/src`]: { status: 201 },
    });
    await bitbucket.commitFileToNewBranch({
      baseCommit: 'c1',
      branch: 'bruno/add-x',
      message: 'Add x',
      path: 'pets/catalog-info.yaml',
      content: 'kind: Bruno\n',
    });
    const form = fetch.mock.calls[0][1]?.body as FormData;
    expect(form.get('branch')).toBe('bruno/add-x');
    expect(form.get('parents')).toBe('c1');
    expect(form.get('/pets/catalog-info.yaml')).toBe('kind: Bruno\n');
  });

  it('deletes a branch', async () => {
    const { host: bitbucket, fetch } = host({
      [`DELETE ${BASE}/refs/branches/bruno%2Fadd-x`]: { status: 204 },
    });
    await bitbucket.deleteBranch('bruno/add-x');
    expect(fetch).toHaveBeenCalledWith(
      `${BASE}/refs/branches/bruno%2Fadd-x`,
      expect.objectContaining({ method: 'DELETE' }),
    );
  });
});
