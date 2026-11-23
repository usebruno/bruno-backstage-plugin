import { configApiRef, useApiHolder } from '@backstage/frontend-plugin-api';
import { ALLOW_RUNTIME_WRITES } from '@usebruno/backstage-plugin-bruno-common';

export default function useRuntimeWritesEnabled(): boolean {
  const configApi = useApiHolder().get(configApiRef);
  return configApi?.getOptionalBoolean(ALLOW_RUNTIME_WRITES) ?? false;
}
