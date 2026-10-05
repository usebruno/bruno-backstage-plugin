import {
  getBitbucketCloudDefaultBranch,
  getBitbucketCloudRequestOptions,
} from '@backstage/integration';
import type {
  BitbucketCloudIntegration,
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
import { ParsedRepoUrl, ScmProvider } from './types';
import { joinPosix } from '../posixPath';

const DEFAULT_TIMEOUT_MS = 10_000;

function parseRepoUrl(url: string): ParsedRepoUrl {
  const segments = new URL(url).pathname.split('/').filter(s => s !== '');
  const owner = segments[0];
  const repo = segments[1];
  if (!owner || !repo) {
    throw new Error(
      `Unsupported Bitbucket Cloud URL: ${url}. Expected <workspace>/<repo>.`,
    );
  }
  if (segments[2] === 'src' && segments[3]) {
    return {
      owner,
      repo,
      ref: segments[3],
      subpath: segments.slice(4).join('/'),
    };
  }
  return { owner, repo, subpath: '' };
}

export function createBitbucketCloudScmProvider(
  integrations: ScmIntegrationRegistry,
): ScmProvider {
  function integrationFor(url: string): BitbucketCloudIntegration {
    const integration = integrations.bitbucketCloud.byUrl(url);
    if (!integration) {
      const host = safeHost(url);
      throw new Error(
        `No Bitbucket Cloud integration is configured for ${host}. Add an ` +
          `integrations.bitbucketCloud entry with host: ${host} to the ` +
          'Backstage configuration. Bitbucket Server is not supported.',
      );
    }
    return integration;
  }

  return {
    type: 'bitbucketCloud',
    label: 'Bitbucket Cloud',
    normalizeUrl: normalizePathStyleUrl,
    parseRepoUrl,
    composeCollectionUrl(normalizedRepoUrl, rootPrefixWithinInput, ref) {
      return composePathStyleCollectionUrl({
        normalizedRepoUrl,
        rootPrefixWithinInput,
        ref,
        parseRepoUrl,
        view: 'src',
        provider: 'Bitbucket Cloud',
      });
    },
    repoRootFromUrl: (url: string) => originPlusSegments(url, 2),

    async resolveDefaultBranch(url: string): Promise<string> {
      return getBitbucketCloudDefaultBranch(url, integrationFor(url).config);
    },

    composeFileUrl(normalizedUrl: string, ref: string, filePath: string) {
      assertSingleSegmentRef(ref, 'Bitbucket Cloud');
      const { owner, repo, subpath } = parseRepoUrl(normalizedUrl);
      return `${
        new URL(normalizedUrl).origin
      }/${owner}/${repo}/src/${ref}/${joinPosix(subpath, filePath)}`;
    },

    async treeExists(normalizedUrl: string, ref: string): Promise<boolean> {
      const { config } = integrationFor(normalizedUrl);
      const { owner, repo, subpath } = parseRepoUrl(normalizedUrl);
      const path = decodeSubpath(subpath)
        .split('/')
        .map(encodeURIComponent)
        .join('/');
      const endpoint = `${config.apiBaseUrl}/repositories/${encodeURIComponent(
        owner,
      )}/${encodeURIComponent(repo)}/src/${encodeURIComponent(ref)}/${
        path ? `${path}/` : ''
      }?pagelen=1`;
      const response = await fetch(endpoint, {
        ...(await getBitbucketCloudRequestOptions(config)),
        signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
      });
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
