import { ProxiedSignInPage, SignInPage } from '@backstage/core-components';
import {
  configApiRef,
  createFrontendModule,
  useApi,
} from '@backstage/frontend-plugin-api';
import { SignInPageBlueprint } from '@backstage/plugin-app-react';
import {
  getSignInProviders,
  SIGN_IN_PROVIDERS_CONFIG_KEY,
} from './signInProviders';

const signInPage = SignInPageBlueprint.make({
  params: {
    loader: async () => props => {
      const configApi = useApi(configApiRef);
      const providers = getSignInProviders(
        configApi.getOptionalStringArray(SIGN_IN_PROVIDERS_CONFIG_KEY),
      );
      if (providers.length === 1 && providers[0] === 'guest') {
        return <ProxiedSignInPage {...props} provider="guest" />;
      }
      return <SignInPage {...props} providers={providers} />;
    },
  },
});

export const signInModule = createFrontendModule({
  pluginId: 'app',
  extensions: [signInPage],
});
