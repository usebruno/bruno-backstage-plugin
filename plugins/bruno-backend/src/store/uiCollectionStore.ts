import {
  DatabaseService,
  isDatabaseConflictError,
} from '@backstage/backend-plugin-api';
import { createLazyTable } from './lazyTable';
import { ConflictError } from '@backstage/errors';
import { UiCollectionRow } from '@usebruno/backstage-plugin-bruno-common';
import { Config } from '@backstage/config';
import { isRuntimeWritesAllowed } from '../service/brunoConfig';

const TABLE_NAME = 'bruno_ui_collections';

interface RawUiCollectionRow
  extends Omit<UiCollectionRow, 'createdBy' | 'createdAt'> {
  owner: string | null;
  part_of: string;
  created_by: string;
  created_at: string;
}

export interface UiCollectionChanges {
  title?: string;
  owner?: string;
  partOf?: string[];
}

export interface UiCollectionStore {
  insert(row: Omit<UiCollectionRow, 'createdAt'>): Promise<void>;
  getByName(name: string): Promise<UiCollectionRow | null>;
  update(name: string, changes: UiCollectionChanges): Promise<boolean>;
  listAll(): Promise<UiCollectionRow[]>;
  delete(name: string): Promise<boolean>;
}

function rowToModel(row: RawUiCollectionRow): UiCollectionRow {
  return {
    name: row.name,
    title: row.title,
    url: row.url,
    ...(row.owner ? { owner: row.owner } : {}),
    partOf: row.part_of
      .split(',')
      .map(apiRef => apiRef.trim())
      .filter(Boolean),
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

export async function createUiCollectionStore(
  database: DatabaseService,
  config: Config,
): Promise<UiCollectionStore> {
  const client = await database.getClient();
  const lazyTable = createLazyTable(client, TABLE_NAME, async () => {
    if (!(await client.schema.hasTable(TABLE_NAME))) {
      try {
        await client.schema.createTable(TABLE_NAME, table => {
          table.text('name').primary();
          table.text('title').notNullable();
          table.text('url').notNullable();
          table.text('owner').notNullable();
          table.text('part_of').notNullable();
          table.text('created_by').notNullable();
          table.text('created_at').notNullable();
        });
      } catch (error) {
        if (!(await client.schema.hasTable(TABLE_NAME))) {
          throw error;
        }
      }
    }
  });

  return {
    async insert(row): Promise<void> {
      if (!isRuntimeWritesAllowed(config)) {
        return;
      }
      await lazyTable.ensure();
      try {
        await client(TABLE_NAME).insert({
          name: row.name,
          title: row.title,
          url: row.url,
          owner: row.owner ?? null,
          part_of: (row.partOf ?? []).join(','),
          created_by: row.createdBy,
          created_at: new Date().toISOString(),
        });
      } catch (error) {
        if (isDatabaseConflictError(error)) {
          throw new ConflictError(
            `A collection named "${row.name}" has already been added from the ` +
              'Bruno UI. Pick a different name.',
          );
        }
        throw error;
      }
    },

    async getByName(name) {
      if (!(await lazyTable.exists())) {
        return null;
      }
      const row = await client(TABLE_NAME)
        .whereRaw('lower(name) = ?', [name.toLocaleLowerCase('en-US')])
        .first();

      return row ? rowToModel(row as RawUiCollectionRow) : null;
    },

    async update(name, changes): Promise<boolean> {
      if (
        !isRuntimeWritesAllowed(config) ||
        Object.keys(changes).length === 0 ||
        !(await lazyTable.exists())
      ) {
        return false;
      }
      const updated = await client(TABLE_NAME)
        .whereRaw('lower(name) = ?', [name.toLocaleLowerCase('en-US')])
        .update({
          ...(changes.title !== undefined && { title: changes.title }),
          ...(changes.owner !== undefined && { owner: changes.owner }),
          ...(changes.partOf !== undefined && {
            part_of: changes.partOf.join(','),
          }),
        });
      return updated > 0;
    },

    async listAll(): Promise<UiCollectionRow[]> {
      if (!(await lazyTable.exists())) {
        return [];
      }
      const rows = await client(TABLE_NAME).select('*');
      return (rows as RawUiCollectionRow[]).map(rowToModel);
    },

    async delete(name): Promise<boolean> {
      if (!isRuntimeWritesAllowed(config) || !(await lazyTable.exists())) {
        return false;
      }
      const removed = await client(TABLE_NAME)
        .whereRaw('lower(name) = ?', [name.toLocaleLowerCase('en-US')])
        .delete();
      return removed > 0;
    },
  };
}
