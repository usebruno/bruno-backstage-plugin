import { DatabaseService } from '@backstage/backend-plugin-api';

export type StoreClient = Awaited<ReturnType<DatabaseService['getClient']>>;

export interface LazyTable {
  ensure(): Promise<void>;
  exists(): Promise<boolean>;
}

export function createLazyTable(
  client: StoreClient,
  tableName: string,
  create: () => Promise<void>,
) {
  let ready: Promise<void> | undefined;
  let known = false;

  return {
    ensure() {
      if (ready == null) {
        ready = create().then(
          () => {
            known = true;
          },
          err => {
            ready = undefined;
            throw err;
          },
        );
      }
      return ready;
    },
    async exists() {
      if (!known) {
        known = await client.schema.hasTable(tableName);
      }
      return known;
    },
  };
}
