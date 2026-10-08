import type { ScmIntegrationRegistry } from '@backstage/integration';
import { createGithubScmProvider } from './github';
import { ScmProvider } from './types';

export function createScmProviderRegistry(
  integrations: ScmIntegrationRegistry,
) {
  const github = createGithubScmProvider(integrations);

  const byType = new Map<string, ScmProvider>([[github.type, github]]);

  return {
    byUrl(url: string): ScmProvider {
      const type = integrations.byUrl(url)?.type;
      const configured = type ? byType.get(type) : null;
      return configured ? configured : github;
    },
  };
}
