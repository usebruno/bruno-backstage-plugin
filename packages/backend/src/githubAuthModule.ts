import { createBackendModule } from '@backstage/backend-plugin-api';
import {
  githubAuthenticator,
  GithubProfile,
} from '@backstage/plugin-auth-backend-module-github-provider';
import {
  authProvidersExtensionPoint,
  createOAuthProviderFactory,
  OAuthAuthenticatorResult,
  SignInResolver,
} from '@backstage/plugin-auth-node';

export const usernameWithGuestsGroup: SignInResolver<
  OAuthAuthenticatorResult<GithubProfile>
> = async (info, ctx) => {
  const { username } = info.result.fullProfile;
  if (!username) {
    throw new Error('GitHub user profile does not contain a username');
  }
  return ctx.issueToken({
    claims: {
      sub: `user:default/${username}`,
      ent: [`user:default/${username}`, 'group:default/guests'],
    },
  });
};

export default createBackendModule({
  pluginId: 'auth',
  moduleId: 'demo-github-provider',
  register(reg) {
    reg.registerInit({
      deps: { providers: authProvidersExtensionPoint },
      async init({ providers }) {
        providers.registerProvider({
          providerId: 'github',
          factory: createOAuthProviderFactory({
            authenticator: githubAuthenticator,
            signInResolver: usernameWithGuestsGroup,
          }),
        });
      },
    });
  },
});
