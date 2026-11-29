import { IdentityProviders } from '@backstage/core-components';
import { githubAuthApiRef } from '@backstage/frontend-plugin-api';

export const SIGN_IN_PROVIDERS_CONFIG_KEY = 'app.signInProviders';

const PROVIDERS: Record<string, IdentityProviders[number]> = {
  guest: 'guest',
  github: {
    id: 'github-auth-provider',
    title: 'GitHub',
    message: 'Sign in using GitHub',
    apiRef: githubAuthApiRef,
  },
};

export function getSignInProviders(ids: string[] = []): IdentityProviders {
  return ids.flatMap(id => PROVIDERS[id] ?? []);
}
