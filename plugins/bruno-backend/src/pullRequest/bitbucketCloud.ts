import { encodePath, scmRequest } from './scmRequest';
import { FetchFn, PullRequestHost } from './types';

export function createBitbucketCloudPullRequestHost(options: {
  fetch: FetchFn;
  apiBaseUrl: string;
  workspace: string;
  repo: string;
  token: string;
}): PullRequestHost {
  const { fetch, apiBaseUrl, workspace, repo, token } = options;
  const label = 'Bitbucket Cloud';
  const base = `${apiBaseUrl.replace(
    /\/+$/,
    '',
  )}/repositories/${encodeURIComponent(workspace)}/${encodeURIComponent(repo)}`;
  const auth = { authorization: `Bearer ${token}` };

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
      headers: { ...auth, 'content-type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      allowNotFound: init.allowNotFound,
    });

  return {
    label,

    async defaultBranch() {
      const data = await call<{ mainbranch?: { name: string } }>(
        `read ${workspace}/${repo}`,
        '',
      );
      if (!data?.mainbranch?.name) {
        throw new Error(`Bitbucket repository ${workspace}/${repo} is empty.`);
      }
      return data.mainbranch.name;
    },

    async branchHead(branch) {
      const data = await call<{ target: { hash: string } }>(
        `read branch ${branch}`,
        `/refs/branches/${encodeURIComponent(branch)}`,
        { allowNotFound: true },
      );
      return data?.target.hash;
    },

    async fileExists(commit, path) {
      const data = await call<unknown>(
        `read ${path}`,
        `/src/${encodeURIComponent(commit)}/${encodePath(path)}?format=meta`,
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
      const form = new FormData();
      form.append('message', message);
      form.append('branch', branch);
      form.append('parents', baseCommit);
      form.append(`/${path}`, content);
      await scmRequest({
        fetch,
        label,
        action: `create branch ${branch}`,
        url: `${base}/src`,
        method: 'POST',
        headers: auth,
        body: form,
      });
    },

    async openPullRequest({ branch, baseBranch, title, description }) {
      const data = await call<{
        id: number;
        links: { html: { href: string } };
      }>('open the pull request', '/pullrequests', {
        method: 'POST',
        body: {
          title,
          description,
          source: { branch: { name: branch } },
          destination: { branch: { name: baseBranch } },
          close_source_branch: true,
        },
      });
      return { link: data!.links.html.href, number: data!.id };
    },

    async deleteBranch(branch) {
      await call(
        `delete branch ${branch}`,
        `/refs/branches/${encodeURIComponent(branch)}`,
        { method: 'DELETE' },
      );
    },
  };
}
