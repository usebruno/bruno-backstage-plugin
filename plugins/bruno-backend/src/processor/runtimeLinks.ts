import { AuthService, DiscoveryService } from '@backstage/backend-plugin-api';
import { BRUNO_PLUGIN_ID } from '../constants';
import { RuntimeLinkReader } from './types';

const FETCH_TIMEOUT_MS = 10_000;

export function createRuntimeLinkReader(options: {
  discovery: DiscoveryService;
  auth: AuthService;
}): RuntimeLinkReader {
  const { discovery, auth } = options;

  return {
    async refsFor(collectionRef: string): Promise<string[]> {
      const baseUrl = await discovery.getBaseUrl(BRUNO_PLUGIN_ID);
      const { token } = await auth.getPluginRequestToken({
        onBehalfOf: await auth.getOwnServiceCredentials(),
        targetPluginId: BRUNO_PLUGIN_ID,
      });

      const query = new URLSearchParams({ collection: collectionRef });
      const res = await fetch(`${baseUrl}/links?${query}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!res.ok) {
        throw new Error(
          `GET /links failed with ${res.status} ${res.statusText}`,
        );
      }

      const body = (await res.json()) as { apiRefs?: unknown } | null;
      const apiRefs =
        typeof body === 'object' && body !== null ? body.apiRefs : null;
      if (!Array.isArray(apiRefs)) {
        throw new Error('GET /links returned a body with no `apiRefs` array');
      }

      const refs = new Set<string>();
      for (const apiRef of apiRefs) {
        if (typeof apiRef === 'string' && apiRef.trim()) {
          refs.add(apiRef);
        }
      }
      return [...refs].sort();
    },
  };
}
