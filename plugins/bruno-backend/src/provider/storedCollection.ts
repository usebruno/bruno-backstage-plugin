import { AuthService, DiscoveryService } from '@backstage/backend-plugin-api';
import { BRUNO_PLUGIN_ID } from '../constants';

export interface StoredCollection {
  name: string;
  title?: string;
  url: string;
  owner?: string;
  partOf: string[];
  createdBy: string;
  createdAt: string;
}

export interface StoredCollectionReader {
  list(): Promise<StoredCollection[]>;
}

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
      });
      if (!res.ok) {
        throw new Error(
          `GET /collections failed with ${res.status} ${res.statusText}`,
        );
      }

      // TODO: Type the GET /collections response
      const body = (await res.json()) as { collections?: unknown } | null;
      const collections =
        typeof body === 'object' && body !== null ? body.collections : null;

      if (!Array.isArray(collections)) {
        throw new Error(
          'GET /collections returned a body with no `collections` array',
        );
      }

      const rows: StoredCollection[] = [];
      for (const rawCollection of collections) {
        if (typeof rawCollection !== 'object' || rawCollection === null)
          continue;

        const row = rawCollection as Record<string, unknown>;
        if (
          typeof row.name !== 'string' ||
          !row.name ||
          typeof row.url !== 'string' ||
          !row.url
        )
          continue;
        rows.push({
          name: row.name,
          ...(typeof row.title === 'string' && row.title
            ? { title: row.title }
            : {}),
          url: row.url,
          ...(typeof row.owner === 'string' && row.owner
            ? { owner: row.owner }
            : {}),
          partOf:
            Array.isArray(row.partOf) &&
            row.partOf.every(v => typeof v === 'string')
              ? (row.partOf as string[])
              : [],
          createdBy: typeof row.createdBy === 'string' ? row.createdBy : '',
          createdAt: typeof row.createdAt === 'string' ? row.createdAt : '',
        });
      }
      return rows;
    },
  };
}
