import type { ScmIntegrationRegistry } from '@backstage/integration';
import { createBitbucketCloudScmProvider } from './bitbucketCloud';
import { createGithubScmProvider } from './github';
import { createGitlabScmProvider } from './gitlab';
import { ScmProvider } from './types';

const PUBLIC_HOSTS: Record<string, string> = {
  'github.com': 'github',
  'gitlab.com': 'gitlab',
  'bitbucket.org': 'bitbucketCloud',
};

const HOST_LABELS: Record<string, string> = {
  github: 'github',
  gitlab: 'gitlab',
  bitbucket: 'bitbucketCloud',
};

export function inferTypeFromHost(url: string): string | null {
  let hostname: string;
  try {
    hostname = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  return PUBLIC_HOSTS[hostname] ?? HOST_LABELS[hostname.split('.')[0]] ?? null;
}

export function createScmProviderRegistry(
  integrations: ScmIntegrationRegistry,
) {
  const github = createGithubScmProvider(integrations);
  const gitlab = createGitlabScmProvider(integrations);
  const bitbucketCloud = createBitbucketCloudScmProvider(integrations);

  const byType = new Map<string, ScmProvider>(
    [github, gitlab, bitbucketCloud].map(provider => [provider.type, provider]),
  );

  return {
    byUrl(url: string): ScmProvider {
      const { host } = new URL(url);
      const type = integrations.byUrl(url)?.type ?? inferTypeFromHost(url);
      const provider = type ? byType.get(type) : undefined;
      if (!provider) {
        throw new Error(
          `Bruno cannot read repositories on ${host}. Configure a GitHub, GitLab or Bitbucket Cloud integration for it.`,
        );
      }
      return provider;
    },
  };
}
