import {
  DatabaseService,
  isDatabaseConflictError,
} from '@backstage/backend-plugin-api';
import { createLazyTable } from './lazyTable';
import { ConflictError } from '@backstage/errors';
import { Config } from '@backstage/config';
import { isRuntimeWritesAllowed } from '../service/brunoConfig';

const TABLE_NAME = 'bruno_runtime_links';

export interface RuntimeLinkData {
  collectionRef: string;
  apiRef: string;
  createdBy: string;
  createdAt: string;
}

export interface RuntimeLinkRow {
  collection_ref: string;
  api_ref: string;
  created_by: string;
  created_at: string;
}

export function rawToModel(row: RuntimeLinkRow): RuntimeLinkData {
  return {
    collectionRef: row.collection_ref,
    apiRef: row.api_ref,
    createdAt: row.created_at,
    createdBy: row.created_by,
  };
}

export interface RuntimeLinkStore {
  insert(rows: Omit<RuntimeLinkData, 'createdAt'>[]): Promise<void>;
  delete(collectionRef: string, apiRef: string): Promise<boolean>;
  deleteForCollection(collectionRef: string): Promise<number>;
  listForCollection(collectionRef: string): Promise<string[]>;
  listAll(): Promise<RuntimeLinkData[]>;
}

export async function createRuntimeLinkStore(
  database: DatabaseService,
  config: Config,
): Promise<RuntimeLinkStore> {
  const client = await database.getClient();
  const lazyTable = createLazyTable(client, TABLE_NAME, async () => {
    try {
      await client.schema.createTable(TABLE_NAME, table => {
        table.text('collection_ref').notNullable();
        table.text('api_ref').notNullable();
        table.text('created_by').notNullable();
        table.text('created_at').notNullable();
        table.primary(['collection_ref', 'api_ref']);
        table.index(['collection_ref']);
      });
    } catch (error) {
      if (!(await client.schema.hasTable(TABLE_NAME))) {
        throw error;
      }
    }
  });
  return {
    async insert(rows): Promise<void> {
      if (!isRuntimeWritesAllowed(config) || rows.length === 0) {
        return;
      }

      await lazyTable.ensure();
      const createdAt = new Date().toISOString();
      try {
        await client(TABLE_NAME).insert(
          rows.map(row => ({
            collection_ref: row.collectionRef,
            api_ref: row.apiRef,
            created_by: row.createdBy,
            created_at: createdAt,
          })),
        );
      } catch (error) {
        if (isDatabaseConflictError(error)) {
          throw new ConflictError(
            `${rows.length === 1 ? rows[0].apiRef : 'One of those APIs'} is ` +
              `already linked to ${rows[0].collectionRef} in this Backstage ` +
              'instance.',
          );
        }
        throw error;
      }
    },

    async delete(collectionRef, apiRef): Promise<boolean> {
      if (!isRuntimeWritesAllowed(config) || !(await lazyTable.exists())) {
        return false;
      }
      const removed = await client(TABLE_NAME)
        .where({ collection_ref: collectionRef, api_ref: apiRef })
        .delete();
      return removed > 0;
    },
    async deleteForCollection(collectionRef): Promise<number> {
      if (!isRuntimeWritesAllowed(config) || !(await lazyTable.exists())) {
        return 0;
      }
      return client(TABLE_NAME)
        .where({ collection_ref: collectionRef })
        .delete();
    },
    async listForCollection(collectionRef): Promise<string[]> {
      if (!(await lazyTable.exists())) {
        return [];
      }
      const rows = await client(TABLE_NAME)
        .where({ collection_ref: collectionRef })
        .select('api_ref');
      return (rows as Pick<RuntimeLinkRow, 'api_ref'>[]).map(
        row => row.api_ref,
      );
    },
    async listAll(): Promise<RuntimeLinkData[]> {
      if (!(await lazyTable.exists())) {
        return [];
      }
      const rows = await client(TABLE_NAME).select('*');
      return (rows as RuntimeLinkRow[]).map(rawToModel);
    },
  };
}
