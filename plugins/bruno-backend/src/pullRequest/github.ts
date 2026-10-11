import { encodePath, scmRequest } from './scmRequest';
import { FetchFn, PullRequestHost } from './types';

export function createGithubPullRequestHost(options: {
  fetch: FetchFn;
  apiBaseUrl: string;
  owner: string;
  repo: string;
  token: string;
}): PullRequestHost {
  const { fetch, apiBaseUrl, owner, repo, token } = options;
  const label = 'GitHub';
  const base = `${apiBaseUrl.replace(/\/+$/, '')}/repos/${encodeURIComponent(
    owner,
  )}/${encodeURIComponent(repo)}`;
  const headers = {
    accept: 'application/vnd.github+json',
    authorization: `Bearer ${token}`,
    'content-type': 'application/json',
    'x-github-api-version': '2022-11-28',
  };

  const call = <T>(
    action: string,
    path: string,
    init: { method?: string; body?: unknown; allowNotFound?: boolean } = {},
  ) =>
    scmRequest<T>({
      fetch,
      label,
      action,
      url: `${base}${path}`,
      method: init.method,
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      allowNotFound: init.allowNotFound,
    });

  return {
    label,

    async defaultBranch() {
      const data = await call<{ default_branch?: string }>(
        `read ${owner}/${repo}`,
        '',
      );
      if (!data?.default_branch) {
        throw new Error(`GitHub repository ${owner}/${repo} is empty.`);
      }
      return data.default_branch;
    },

    async branchHead(branch) {
      const data = await call<{ object: { sha: string } }>(
        `read branch ${branch}`,
        `/git/ref/heads/${encodePath(branch)}`,
        { allowNotFound: true },
      );
      return data?.object.sha;
    },

    async fileExists(commit, path) {
      const data = await call<unknown>(
        `read ${path}`,
        `/contents/${encodePath(path)}?ref=${encodeURIComponent(commit)}`,
        { allowNotFound: true },
      );
      return data !== undefined;
    },

    async commitFileToNewBranch({
      baseCommit,
      branch,
      message,
      path,
      content,
    }) {
      const parent = await call<{ tree: { sha: string } }>(
        `read commit ${baseCommit}`,
        `/git/commits/${encodeURIComponent(baseCommit)}`,
      );
      const tree = await call<{ sha: string }>('create a tree', '/git/trees', {
        method: 'POST',
        body: {
          base_tree: parent!.tree.sha,
          tree: [{ path, mode: '100644', type: 'blob', content }],
        },
      });
      const commit = await call<{ sha: string }>(
        'create a commit',
        '/git/commits',
        {
          method: 'POST',
          body: { message, tree: tree!.sha, parents: [baseCommit] },
        },
      );
      await call(`create branch ${branch}`, '/git/refs', {
        method: 'POST',
        body: { ref: `refs/heads/${branch}`, sha: commit!.sha },
      });
    },

    async openPullRequest({ branch, baseBranch, title, description }) {
      const data = await call<{ html_url: string; number: number }>(
        'open the pull request',
        '/pulls',
        {
          method: 'POST',
          body: { title, body: description, head: branch, base: baseBranch },
        },
      );
      return { link: data!.html_url, number: data!.number };
    },

    async deleteBranch(branch) {
      await call(
        `delete branch ${branch}`,
        `/git/refs/heads/${encodePath(branch)}`,
        { method: 'DELETE' },
      );
    },
  };
}
