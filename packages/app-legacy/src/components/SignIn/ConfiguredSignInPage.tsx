import { ProxiedSignInPage, SignInPage } from '@backstage/core-components';
import {
  configApiRef,
  SignInPageProps,
  useApi,
} from '@backstage/core-plugin-api';
import {
  getSignInProviders,
  SIGN_IN_PROVIDERS_CONFIG_KEY,
} from './signInProviders';

export const ConfiguredSignInPage = (props: SignInPageProps) => {
  const configApi = useApi(configApiRef);
  const providers = getSignInProviders(
    configApi.getOptionalStringArray(SIGN_IN_PROVIDERS_CONFIG_KEY),
  );
  if (providers.length === 1 && providers[0] === 'guest') {
    return <ProxiedSignInPage {...props} provider="guest" />;
  }
  return <SignInPage {...props} auto providers={providers} />;
};
