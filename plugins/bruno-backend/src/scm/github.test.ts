import { ConfigReader } from '@backstage/config';
import { ScmIntegrations } from '@backstage/integration';
import { createGithubScmProvider } from './github';

describe('createGithubScmProvider', () => {
  it('refuses a GitHub host without a configured apiBaseUrl', async () => {
    const provider = createGithubScmProvider(
      ScmIntegrations.fromConfig(
        new ConfigReader({
          integrations: { github: [{ host: 'ghe.example.com' }] },
        }),
      ),
    );
    await expect(
      provider.resolveDefaultBranch('https://ghe.example.com/o/r'),
    ).rejects.toThrow(
      'No GitHub API base URL is configured for ghe.example.com.',
    );
  });
});
