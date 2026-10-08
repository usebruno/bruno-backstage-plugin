import {
  getGitLabIntegrationRelativePath,
  getGitLabRequestOptions,
} from '@backstage/integration';
import type {
  GitLabIntegration,
  ScmIntegrationRegistry,
} from '@backstage/integration';
import {
  assertSingleSegmentRef,
  composePathStyleCollectionUrl,
  decodeSubpath,
  normalizePathStyleUrl,
  safeHost,
} from './normalize';
import { ParsedRepoUrl, ScmProvider } from './types';
import { joinPosix } from '../posixPath';

const DEFAULT_TIMEOUT_MS = 10_000;

function projectSegmentsOf(segments: string[]): string[] {
  const dash = segments.indexOf('-');
  return dash === -1 ? segments : segments.slice(0, dash);
}

function parseRepoUrl(url: string): ParsedRepoUrl {
  const segments = new URL(url).pathname.split('/').filter(s => s !== '');
  const projectSegments = projectSegmentsOf(segments);
  if (projectSegments.length < 2) {
    throw new Error(
      `Unsupported GitLab URL: ${url}. Expected at least <group>/<project>.`,
    );
  }
  const repo = projectSegments[projectSegments.length - 1];
  const owner = projectSegments.slice(0, -1).join('/');
  const dash = projectSegments.length;
  if (dash === segments.length) {
    return { owner, repo, subpath: '' };
  }
  const view = segments[dash + 1];
  if (view !== 'tree') {
    throw new Error(
      `Unsupported GitLab URL: ${url}. Expected a project or /-/tree/ URL, got /-/${
        view ?? ''
      }/.`,
    );
  }
  const ref = segments[dash + 2];
  if (!ref) {
    return { owner, repo, subpath: '' };
  }
  return { owner, repo, ref, subpath: segments.slice(dash + 3).join('/') };
}

function repoRootFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const projectSegments = projectSegmentsOf(
      u.pathname.split('/').filter(Boolean),
    );
    if (projectSegments.length < 2) {
      return url;
    }
    return `${u.origin}/${projectSegments.join('/')}`;
  } catch {
    return url;
  }
}

export function stripInstanceRelativePath(
  projectPath: string,
  relativePath: string,
): string {
  if (!relativePath) {
    return projectPath;
  }
  const prefix = `${relativePath.replace(/^\/+/, '')}/`;
  return projectPath.startsWith(prefix)
    ? projectPath.slice(prefix.length)
    : projectPath;
}

export function createGitlabScmProvider(
  integrations: ScmIntegrationRegistry,
): ScmProvider {
  function integrationFor(url: string): GitLabIntegration {
    const integration = integrations.gitlab.byUrl(url);
    if (!integration) {
      const host = safeHost(url);
      throw new Error(
        `No GitLab integration is configured for ${host}. Add an ` +
          `integrations.gitlab entry with host: ${host} (and apiBaseUrl for a ` +
          'self-hosted instance) to the Backstage configuration.',
      );
    }
    return integration;
  }

  function projectApiUrl(integration: GitLabIntegration, url: string): string {
    const { owner, repo } = parseRepoUrl(url);
    const projectPath = stripInstanceRelativePath(
      joinPosix(owner, repo),
      getGitLabIntegrationRelativePath(integration.config),
    );
    return `${integration.config.apiBaseUrl}/projects/${encodeURIComponent(
      projectPath,
    )}`;
  }

  async function get(
    integration: GitLabIntegration,
    endpoint: string,
  ): Promise<Response> {
    return integration.fetch(endpoint, {
      ...getGitLabRequestOptions(integration.config),
      signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    });
  }

  return {
    type: 'gitlab',
    label: 'GitLab',
    normalizeUrl: normalizePathStyleUrl,
    parseRepoUrl,
    composeCollectionUrl(normalizedRepoUrl, rootPrefixWithinInput, ref) {
      return composePathStyleCollectionUrl({
        normalizedRepoUrl,
        rootPrefixWithinInput,
        ref,
        parseRepoUrl,
        view: '-/tree',
        provider: 'GitLab',
      });
    },
    repoRootFromUrl,

    async resolveDefaultBranch(url: string): Promise<string> {
      const integration = integrationFor(url);
      const { owner, repo } = parseRepoUrl(url);
      const response = await get(integration, projectApiUrl(integration, url));
      if (!response.ok) {
        throw new Error(
          `Could not resolve the default branch of ${owner}/${repo}: ` +
            `${response.status} ${response.statusText}`,
        );
      }
      const project = (await response.json()) as { default_branch?: unknown };
      const branch = project.default_branch;
      if (typeof branch !== 'string' || !branch) {
        throw new Error(
          `GitLab reported no default branch for ${owner}/${repo}`,
        );
      }
      return branch;
    },

    composeFileUrl(normalizedUrl: string, ref: string, filePath: string) {
      assertSingleSegmentRef(ref, 'GitLab');
      const { owner, repo, subpath } = parseRepoUrl(normalizedUrl);
      return `${new URL(normalizedUrl).origin}/${joinPosix(
        owner,
        repo,
      )}/-/blob/${ref}/${joinPosix(subpath, filePath)}`;
    },

    async treeExists(normalizedUrl: string, ref: string): Promise<boolean> {
      const integration = integrationFor(normalizedUrl);
      const { owner, repo, subpath } = parseRepoUrl(normalizedUrl);
      const endpoint = new URL(
        `${projectApiUrl(integration, normalizedUrl)}/repository/tree`,
      );
      endpoint.searchParams.set('ref', ref);
      endpoint.searchParams.set('per_page', '1');
      const path = decodeSubpath(subpath);
      if (path) {
        endpoint.searchParams.set('path', path);
      }
      const response = await get(integration, endpoint.toString());
      if (response.ok) {
        return true;
      }
      if (response.status === 404) {
        return false;
      }
      throw new Error(
        `Could not check ${owner}/${repo}@${ref}/${subpath}: ` +
          `${response.status} ${response.statusText}`,
      );
    },
  };
}
