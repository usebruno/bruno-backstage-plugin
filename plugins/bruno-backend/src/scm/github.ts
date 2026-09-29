import { DefaultGithubCredentialsProvider } from '@backstage/integration';
import type {
  GithubCredentialsProvider,
  ScmIntegrationRegistry,
} from '@backstage/integration';
import {
  composePathStyleCollectionUrl,
  normalizePathStyleUrl,
  originPlusSegments,
} from './normalize';
import { ParsedRepoUrl, ScmProvider, TreeIdentityCheck } from './types';
import { TreeIdentity } from '../types';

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
    // `headers` is preferred over `token`: it is what the provider fills in for
    // a GitHub App, and it already carries the right scheme for each type.
    if (credentials.headers) {
      return { ...base, ...credentials.headers };
    }
    if (credentials.token) {
      return { ...base, authorization: `Bearer ${credentials.token}` };
    }
  } catch {
    // No host credential for this repo (e.g. a GitHub App not installed there).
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

export function decodeSubpath(subpath: string) {
  return subpath.split('/').map(decodeURIComponent).join('/');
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
  const apiBaseUrlFor = (url: string): string =>
    integrations.github.byUrl(url)?.config.apiBaseUrl ??
    'https://api.github.com';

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

  return {
    type: 'github',
    label: 'GitHub',
    normalizeUrl: normalizePathStyleUrl,
    parseRepoUrl,
    composeCollectionUrl,
    repoRootFromUrl,
    async checkTreeIdentity(
      url: string,
      cached: TreeIdentity,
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
        ifNoneMatch: cached?.httpEtag,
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

      if (cached?.commit === commit) {
        return { status: 'unchanged' };
      }

      return {
        status: 'changed',
        identity: {
          httpEtag: result.httpEtag,
          commit,
        },
      };
    },
  };
}

interface Commit {
  sha: string;
}

export type ConditionalGetResult =
  | { kind: 'not-modified' }
  | { kind: 'ok'; httpEtag: string | null; body: Commit[] }
  | { kind: 'failed'; message: string };

export async function conditionalGetJson(args: {
  url: string;
  headers: Record<string, string>;
  ifNoneMatch: string | null;
  timeoutMs?: number;
}): Promise<ConditionalGetResult> {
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
