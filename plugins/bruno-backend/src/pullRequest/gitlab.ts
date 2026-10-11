import { scmRequest } from './scmRequest';
import { FetchFn, PullRequestHost } from './types';

export function createGitlabPullRequestHost(options: {
  fetch: FetchFn;
  apiBaseUrl: string;
  projectPath: string;
  token: string;
}): PullRequestHost {
  const { fetch, apiBaseUrl, projectPath, token } = options;
  const label = 'GitLab';
  const base = `${apiBaseUrl.replace(/\/+$/, '')}/projects/${encodeURIComponent(
    projectPath,
  )}`;
  const headers = {
    authorization: `Bearer ${token}`,
    'content-type': 'application/json',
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
        `read ${projectPath}`,
        '',
      );
      if (!data?.default_branch) {
        throw new Error(`GitLab project ${projectPath} is empty.`);
      }
      return data.default_branch;
    },

    async branchHead(branch) {
      const data = await call<{ commit: { id: string } }>(
        `read branch ${branch}`,
        `/repository/branches/${encodeURIComponent(branch)}`,
        { allowNotFound: true },
      );
      return data?.commit.id;
    },

    async fileExists(commit, path) {
      const data = await call<unknown>(
        `read ${path}`,
        `/repository/files/${encodeURIComponent(path)}?ref=${encodeURIComponent(
          commit,
        )}`,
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
      await call(`create branch ${branch}`, '/repository/commits', {
        method: 'POST',
        body: {
          branch,
          start_sha: baseCommit,
          commit_message: message,
          actions: [{ action: 'create', file_path: path, content }],
        },
      });
    },

    async openPullRequest({ branch, baseBranch, title, description }) {
      const data = await call<{ web_url: string; iid: number }>(
        'open the merge request',
        '/merge_requests',
        {
          method: 'POST',
          body: {
            source_branch: branch,
            target_branch: baseBranch,
            title,
            description,
            remove_source_branch: true,
          },
        },
      );
      return { link: data!.web_url, number: data!.iid };
    },

    async deleteBranch(branch) {
      await call(
        `delete branch ${branch}`,
        `/repository/branches/${encodeURIComponent(branch)}`,
        { method: 'DELETE' },
      );
    },
  };
}
