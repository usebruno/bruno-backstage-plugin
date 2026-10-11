import { LoggerService } from '@backstage/backend-plugin-api';
import { ConflictError, InputError, NotFoundError } from '@backstage/errors';
import {
  getGitLabIntegrationRelativePath,
  ScmIntegrationRegistry,
} from '@backstage/integration';
import { randomBytes } from 'node:crypto';
import { createScmProviderRegistry } from '../scm';
import { stripInstanceRelativePath } from '../scm/gitlab';
import { decodeSubpath } from '../scm/normalize';
import { joinPosix } from '../posixPath';
import { errorMessage } from '../utils/errors';
import { createBitbucketCloudPullRequestHost } from './bitbucketCloud';
import { createGithubPullRequestHost } from './github';
import { createGitlabPullRequestHost } from './gitlab';
import { encodePath } from './scmRequest';
import { FetchFn, PullRequestHost } from './types';

export interface OpenPullRequestInput {
  collectionUrl: string;
  token: string;
  name: string;
  filename: string;
  content: string;
  title: string;
  description: string;
}

export interface OpenPullRequestResult {
  provider: string;
  link: string;
  number: number;
  branch: string;
  baseBranch: string;
  path: string;
  location?: string;
}

export interface PullRequestService {
  open(input: OpenPullRequestInput): Promise<OpenPullRequestResult>;
}

function branchName(name: string): string {
  const slug = name.toLocaleLowerCase('en-US').replace(/[^a-z0-9-]+/g, '-');
  return `bruno/add-${slug}-${randomBytes(4).toString('hex')}`;
}

export function createPullRequestService(options: {
  integrations: ScmIntegrationRegistry;
  logger: LoggerService;
  fetch?: FetchFn;
}): PullRequestService {
  const { integrations, logger } = options;
  const fetchFn: FetchFn =
    options.fetch ?? ((input, init) => fetch(input, init));
  const scm = createScmProviderRegistry(integrations);

  function resolveHost(
    url: string,
    token: string,
  ): { provider: string; host: PullRequestHost; folder: string } {
    const integration = integrations.byUrl(url);
    if (!integration) {
      throw new InputError(
        `No integration is configured for ${url}. Add one under ` +
          '`integrations` in app-config.yaml.',
      );
    }
    let owner: string;
    let repo: string;
    let folder: string;
    try {
      const parsed = scm.byUrl(url).parseRepoUrl(url);
      ({ owner, repo } = parsed);
      folder = decodeSubpath(parsed.subpath);
    } catch (e) {
      throw new InputError(errorMessage(e));
    }

    const github = integrations.github.byUrl(url);
    if (github) {
      if (!github.config.apiBaseUrl) {
        throw new InputError(
          `The GitHub integration for ${github.config.host} has no ` +
            '`apiBaseUrl`. Set it in app-config.yaml.',
        );
      }
      return {
        provider: 'github',
        host: createGithubPullRequestHost({
          fetch: fetchFn,
          apiBaseUrl: github.config.apiBaseUrl,
          owner,
          repo,
          token,
        }),
        folder,
      };
    }
    const gitlab = integrations.gitlab.byUrl(url);
    if (gitlab) {
      return {
        provider: 'gitlab',
        host: createGitlabPullRequestHost({
          fetch: fetchFn,
          apiBaseUrl: gitlab.config.apiBaseUrl,
          projectPath: stripInstanceRelativePath(
            `${owner}/${repo}`,
            getGitLabIntegrationRelativePath(gitlab.config),
          ),
          token,
        }),
        folder,
      };
    }
    const bitbucketCloud = integrations.bitbucketCloud.byUrl(url);
    if (bitbucketCloud) {
      return {
        provider: 'bitbucketCloud',
        host: createBitbucketCloudPullRequestHost({
          fetch: fetchFn,
          apiBaseUrl: bitbucketCloud.config.apiBaseUrl,
          workspace: owner,
          repo,
          token,
        }),
        folder,
      };
    }
    throw new InputError(
      `${integration.title} is a ${integration.type} host. Pull requests can ` +
        'only be opened on GitHub, GitLab and Bitbucket Cloud.',
    );
  }

  function locationFor(url: string, baseBranch: string, path: string) {
    try {
      const provider = scm.byUrl(url);
      return provider.composeFileUrl(
        provider.repoRootFromUrl(url),
        baseBranch,
        encodePath(path),
      );
    } catch (e) {
      logger.warn(
        `Could not compose the catalog location for ${url}`,
        e as Error,
      );
      return undefined;
    }
  }

  return {
    async open(input) {
      const { provider, host, folder } = resolveHost(
        input.collectionUrl,
        input.token,
      );
      const path = joinPosix(folder, input.filename);
      const baseBranch = await host.defaultBranch();
      const baseCommit = await host.branchHead(baseBranch);
      if (!baseCommit) {
        throw new NotFoundError(
          `Branch ${baseBranch} does not exist on ${host.label}.`,
        );
      }
      if (await host.fileExists(baseCommit, path)) {
        throw new ConflictError(
          `${path} already exists on ${baseBranch}. Choose another file name.`,
        );
      }
      const branch = branchName(input.name);
      if (await host.branchHead(branch)) {
        throw new ConflictError(
          `Branch ${branch} already exists on ${host.label}. Try again.`,
        );
      }

      await host.commitFileToNewBranch({
        baseCommit,
        branch,
        message: input.title,
        path: path,
        content: input.content,
      });

      let pullRequest: { link: string; number: number };
      try {
        pullRequest = await host.openPullRequest({
          branch,
          baseBranch,
          title: input.title,
          description: input.description,
        });
      } catch (e) {
        await host
          .deleteBranch(branch)
          .catch(cleanup =>
            logger.warn(
              `Could not delete branch ${branch} on ${host.label} after the ` +
                'pull request was refused; remove it by hand.',
              cleanup as Error,
            ),
          );
        throw e;
      }

      return {
        provider,
        ...pullRequest,
        branch,
        baseBranch,
        path: path,
        location: locationFor(input.collectionUrl, baseBranch, path),
      };
    },
  };
}
