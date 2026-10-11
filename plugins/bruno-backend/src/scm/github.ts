import { DefaultGithubCredentialsProvider } from '@backstage/integration';
import type {
  GithubCredentialsProvider,
  ScmIntegrationRegistry,
} from '@backstage/integration';
import {
  assertSingleSegmentRef,
  composePathStyleCollectionUrl,
  decodeSubpath,
  normalizePathStyleUrl,
  originPlusSegments,
  safeHost,
} from './normalize';
import {
  Commit,
  ConditionalGetResult,
  ParsedRepoUrl,
  Repository,
  ScmProvider,
  TreeIdentityCheck,
} from './types';
import { TreeIdentity } from '../types';
import { joinPosix } from '../posixPath';

const DEFAULT_TIMEOUT_MS = 10_000;

async function githubApiHeaders(
  githubCredentials: GithubCredentialsProvider,
  url: string,
): Promise<Record<string, string>> {
  const base: Record<string, string> = {
    accept: 'application/vnd.github+json',
    'x-github-api-version': '2022-11-28',
  };
  try {
    const credentials = await githubCredentials.getCredentials({ url });
    if (credentials.headers) {
      return { ...base, ...credentials.headers };
    }
    if (credentials.token) {
      return { ...base, authorization: `Bearer ${credentials.token}` };
    }
  } catch {
    return base;
  }
  return base;
}

function parseRepoUrl(url: string): ParsedRepoUrl {
  const segments = new URL(url).pathname.split('/').filter(s => s !== '');
  const owner = segments[0];
  const repo = segments[1];
  if (!owner || !repo) {
    throw new Error(`Unsupported GitHub URL: ${url}`);
  }
  if (segments[2] === 'tree' && segments[3]) {
    return {
      owner,
      repo,
      ref: segments[3],
      subpath: segments.slice(4).join('/'),
    };
  }
  return { owner, repo, subpath: '' };
}

export function firstCommitSha(commits: Commit[]): string | null {
  if (!Array.isArray(commits) || commits.length === 0) {
    return null;
  }
  const sha = commits[0].sha;
  return typeof sha === 'string' && sha ? sha : null;
}

export function createGithubScmProvider(
  integrations: ScmIntegrationRegistry,
): ScmProvider {
  const credentials =
    DefaultGithubCredentialsProvider.fromIntegrations(integrations);
  const apiBaseUrlFor = (url: string): string => {
    const apiBaseUrl = integrations.github.byUrl(url)?.config.apiBaseUrl;
    if (!apiBaseUrl) {
      const host = safeHost(url);
      throw new Error(
        `No GitHub API base URL is configured for ${host}. Add an ` +
          `integrations.github entry with host: ${host} and apiBaseUrl to ` +
          'the Backstage configuration.',
      );
    }
    return apiBaseUrl;
  };

  const composeCollectionUrl = (
    normalizedRepoUrl: string,
    rootPrefixWithinInput: string,
    ref: string,
  ) => {
    return composePathStyleCollectionUrl({
      normalizedRepoUrl,
      rootPrefixWithinInput,
      ref,
      parseRepoUrl,
      view: 'tree',
      provider: 'GitHub',
    });
  };

  const repoRootFromUrl = (url: string) => originPlusSegments(url, 2);

  async function resolveDefaultBranch(url: string): Promise<string> {
    const { owner, repo } = parseRepoUrl(url);

    const endpoint = new URL(`${apiBaseUrlFor(url)}/repos/${owner}/${repo}`);

    const result = await conditionalGetJson<Repository>({
      url: endpoint.toString(),
      headers: await githubApiHeaders(credentials, url),
      ifNoneMatch: null,
    });

    if (result.kind !== 'ok') {
      throw new Error(
        `Could not resolve the default branch of ${owner}/${repo}: ${
          result.kind === 'failed' ? result.message : result.kind
        }`,
      );
    }

    const branch = result.body.default_branch;

    if (typeof branch !== 'string' || !branch) {
      throw new Error(`GitHub reported no default branch for ${owner}/${repo}`);
    }

    return branch;
  }

  function composeFileUrl(
    normalizedUrl: string,
    ref: string,
    filePath: string,
  ): string {
    assertSingleSegmentRef(ref, 'GitHub');
    const u = new URL(normalizedUrl);
    const { owner, repo, subpath } = parseRepoUrl(normalizedUrl);
    return `${u.protocol}//${u.host}/${owner}/${repo}/blob/${ref}/${joinPosix(
      subpath,
      filePath,
    )}`;
  }

  async function treeExists(
    normalizedUrl: string,
    ref: string,
  ): Promise<boolean> {
    const { owner, repo, subpath } = parseRepoUrl(normalizedUrl);

    const endpoint = new URL(
      `${apiBaseUrlFor(normalizedUrl)}/repos/${owner}/${repo}/contents${
        subpath ? `/${subpath}` : ''
      }`,
    );
    endpoint.searchParams.set('ref', ref);

    const result = await conditionalGetJson<unknown>({
      url: endpoint.toString(),
      headers: await githubApiHeaders(credentials, normalizedUrl),
      ifNoneMatch: null,
    });

    if (result.kind === 'ok') {
      return true;
    }
    if (result.kind === 'failed' && result.status === 404) {
      return false;
    }
    throw new Error(
      `Could not check ${owner}/${repo}@${ref}/${subpath}: ${
        result.kind === 'failed' ? result.message : result.kind
      }`,
    );
  }

  return {
    type: 'github',
    label: 'GitHub',
    normalizeUrl: normalizePathStyleUrl,
    parseRepoUrl,
    composeCollectionUrl,
    repoRootFromUrl,
    resolveDefaultBranch,
    composeFileUrl,
    treeExists,
    async checkTreeIdentity(
      url: string,
      cached: TreeIdentity | null,
    ): Promise<TreeIdentityCheck> {
      const { owner, repo, ref, subpath } = parseRepoUrl(url);

      const endpoint = new URL(
        `${apiBaseUrlFor(url)}/repos/${owner}/${repo}/commits`,
      );

      endpoint.searchParams.set('per_page', '1');
      if (ref) {
        endpoint.searchParams.set('sha', ref);
      }
      const scopedPath = decodeSubpath(subpath);
      if (scopedPath) {
        endpoint.searchParams.set('path', scopedPath);
      }

      const result = await conditionalGetJson({
        url: endpoint.toString(),
        headers: await githubApiHeaders(credentials, url),
        ifNoneMatch: cached?.httpEtag ?? null,
      });

      if (result.kind === 'not-modified') {
        return { status: 'unchanged' };
      }
      if (result.kind === 'failed') {
        return { status: 'unknown' };
      }

      const commit = firstCommitSha(result.body);

      if (!commit) {
        return { status: 'unknown' };
      }

      const identity: TreeIdentity = { httpEtag: result.httpEtag, commit };

      if (cached?.commit === commit) {
        return { status: 'unchanged', identity };
      }

      return { status: 'changed', identity };
    },
  };
}

export async function conditionalGetJson<T = Commit[]>(args: {
  url: string;
  headers: Record<string, string>;
  ifNoneMatch: string | null;
  timeoutMs?: number;
}): Promise<ConditionalGetResult<T>> {
  const { url, headers, ifNoneMatch, timeoutMs = DEFAULT_TIMEOUT_MS } = args;
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        ...headers,
        ...(ifNoneMatch && { 'if-none-match': ifNoneMatch }),
      },
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (response.status === 304) {
      return { kind: 'not-modified' };
    }
    if (!response.ok) {
      return {
        kind: 'failed',
        message: `${response.status} ${response.statusText}`,
        status: response.status,
      };
    }
    return {
      kind: 'ok',
      httpEtag: response.headers.get('etag') ?? null,
      body: await response.json(),
    };
  } catch (e) {
    return { kind: 'failed', message: String((e as Error)?.message ?? e) };
  }
}
