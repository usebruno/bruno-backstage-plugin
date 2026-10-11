import { createGithubPullRequestHost } from './github';
import { fakeFetch, Route } from './testUtils';

const BASE = 'https://api.github.com/repos/o/r';

const host = (routes: Record<string, Route>) => {
  const fetch = fakeFetch(routes);
  return {
    fetch,
    host: createGithubPullRequestHost({
      fetch,
      apiBaseUrl: 'https://api.github.com/',
      owner: 'o',
      repo: 'r',
      token: 'secret',
    }),
  };
};

describe('createGithubPullRequestHost', () => {
  it('reads the default branch', async () => {
    const { host: github } = host({
      [`GET ${BASE}`]: { status: 200, body: { default_branch: 'main' } },
    });
    await expect(github.defaultBranch()).resolves.toBe('main');
  });

  it('rejects an empty repository', async () => {
    const { host: github } = host({
      [`GET ${BASE}`]: { status: 200, body: {} },
    });
    await expect(github.defaultBranch()).rejects.toThrow(
      'GitHub repository o/r is empty.',
    );
  });

  it('reads a branch head and reports a missing branch', async () => {
    const { host: github } = host({
      [`GET ${BASE}/git/ref/heads/main`]: {
        status: 200,
        body: { object: { sha: 'abc' } },
      },
    });
    await expect(github.branchHead('main')).resolves.toBe('abc');
    await expect(github.branchHead('missing')).resolves.toBeUndefined();
  });

  it('checks whether a file exists', async () => {
    const { host: github } = host({
      [`GET ${BASE}/contents/a/b.yaml?ref=c1`]: { status: 200, body: {} },
    });
    await expect(github.fileExists('c1', 'a/b.yaml')).resolves.toBe(true);
    await expect(github.fileExists('c1', 'x.yaml')).resolves.toBe(false);
  });

  it('deletes a branch', async () => {
    const { host: github, fetch } = host({
      [`DELETE ${BASE}/git/refs/heads/bruno/add-x`]: { status: 204 },
    });
    await github.deleteBranch('bruno/add-x');
    expect(fetch).toHaveBeenCalledWith(
      `${BASE}/git/refs/heads/bruno/add-x`,
      expect.objectContaining({ method: 'DELETE' }),
    );
  });
});
