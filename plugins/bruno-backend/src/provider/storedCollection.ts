import { AuthService, DiscoveryService } from '@backstage/backend-plugin-api';
import {
  BRUNO_PLUGIN_ID,
  ListCollectionsResponse,
} from '@usebruno/backstage-plugin-bruno-common';
import { HTTP_TIMEOUT_MS } from '../constants';
import { StoredCollection, StoredCollectionReader } from './types';

export function createStoreCollectionReader(options: {
  discovery: DiscoveryService;
  auth: AuthService;
}): StoredCollectionReader {
  const { discovery, auth } = options;
  return {
    async list(): Promise<StoredCollection[]> {
      const baseUrl = await discovery.getBaseUrl(BRUNO_PLUGIN_ID);

      const { token } = await auth.getPluginRequestToken({
        onBehalfOf: await auth.getOwnServiceCredentials(),
        targetPluginId: BRUNO_PLUGIN_ID,
      });

      const res = await fetch(`${baseUrl}/collections`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
      });
      if (!res.ok) {
        throw new Error(
          `GET /collections failed with ${res.status} ${res.statusText}`,
        );
      }

      const body =
        (await res.json()) as Partial<ListCollectionsResponse> | null;
      const collections = body?.collections;

      if (!Array.isArray(collections)) {
        throw new Error(
          'GET /collections returned a body with no `collections` array',
        );
      }

      const rows: StoredCollection[] = [];
      for (const row of collections) {
        if (typeof row !== 'object' || row === null) continue;

        if (
          typeof row.name !== 'string' ||
          !row.name ||
          typeof row.url !== 'string' ||
          !row.url ||
          typeof row.owner !== 'string' ||
          !row.owner
        )
          continue;
        rows.push({
          name: row.name,
          ...(typeof row.title === 'string' && row.title
            ? { title: row.title }
            : {}),
          url: row.url,
          owner: row.owner,
          partOf:
            Array.isArray(row.partOf) &&
            row.partOf.every(v => typeof v === 'string')
              ? row.partOf
              : [],
        });
      }
      return rows;
    },
  };
}
