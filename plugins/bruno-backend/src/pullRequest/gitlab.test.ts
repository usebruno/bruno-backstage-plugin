import { createGitlabPullRequestHost } from './gitlab';
import { fakeFetch, Route } from './testUtils';

const BASE = 'https://gitlab.com/api/v4/projects/group%2Frepo';

const host = (routes: Record<string, Route>) => {
  const fetch = fakeFetch(routes);
  return {
    fetch,
    host: createGitlabPullRequestHost({
      fetch,
      apiBaseUrl: 'https://gitlab.com/api/v4/',
      projectPath: 'group/repo',
      token: 'secret',
    }),
  };
};

describe('createGitlabPullRequestHost', () => {
  it('rejects an empty project', async () => {
    const { host: gitlab } = host({
      [`GET ${BASE}`]: { status: 200, body: {} },
    });
    await expect(gitlab.defaultBranch()).rejects.toThrow(
      'GitLab project group/repo is empty.',
    );
  });

  it('checks whether a file exists', async () => {
    const { host: gitlab } = host({
      [`GET ${BASE}/repository/files/a%2Fb.yaml?ref=c1`]: {
        status: 200,
        body: {},
      },
    });
    await expect(gitlab.fileExists('c1', 'a/b.yaml')).resolves.toBe(true);
    await expect(gitlab.fileExists('c1', 'x.yaml')).resolves.toBe(false);
  });

  it('deletes a branch', async () => {
    const { host: gitlab, fetch } = host({
      [`DELETE ${BASE}/repository/branches/bruno%2Fadd-x`]: { status: 204 },
    });
    await gitlab.deleteBranch('bruno/add-x');
    expect(fetch).toHaveBeenCalledWith(
      `${BASE}/repository/branches/bruno%2Fadd-x`,
      expect.objectContaining({ method: 'DELETE' }),
    );
  });
});
