import { DatabaseService } from '@backstage/backend-plugin-api';
import { TestDatabases } from '@backstage/backend-test-utils';
import { ConfigReader } from '@backstage/config';
import { ConflictError } from '@backstage/errors';
import { createRuntimeLinkStore, rawToModel } from './runtimeLinksStore';

jest.setTimeout(60_000);

const writesConfig = (allowRuntimeWrites: boolean) =>
  new ConfigReader({ bruno: { allowRuntimeWrites } });

const databases = TestDatabases.create({ ids: ['SQLITE_3'] });

async function database(): Promise<DatabaseService> {
  const knex = await databases.init('SQLITE_3');
  return { getClient: async () => knex };
}

function fakeDatabase(options: {
  hasTable: boolean;
  createTable?: jest.Mock;
  insert?: jest.Mock;
}): DatabaseService {
  const client = Object.assign(
    jest.fn(() => ({ insert: options.insert ?? jest.fn() })),
    {
      schema: {
        hasTable: jest.fn().mockResolvedValue(options.hasTable),
        createTable:
          options.createTable ?? jest.fn().mockRejectedValue(new Error('race')),
      },
    },
  );
  return { getClient: async () => client } as unknown as DatabaseService;
}

const COLLECTION = 'bruno:default/pets';
const createdBy = 'user:default/jane';

describe('rawToModel', () => {
  it('maps a row to the model', () => {
    expect(
      rawToModel({
        collection_ref: COLLECTION,
        api_ref: 'api:default/a',
        created_by: createdBy,
        created_at: '2026-01-01T00:00:00.000Z',
      }),
    ).toEqual({
      collectionRef: COLLECTION,
      apiRef: 'api:default/a',
      createdBy,
      createdAt: '2026-01-01T00:00:00.000Z',
    });
  });
});

describe('createRuntimeLinkStore', () => {
  it('reads nothing before the table exists', async () => {
    const store = await createRuntimeLinkStore(
      await database(),
      writesConfig(true),
    );
    await expect(store.listAll()).resolves.toEqual([]);
    await expect(store.listForCollection(COLLECTION)).resolves.toEqual([]);
    await expect(store.delete(COLLECTION, 'api:default/a')).resolves.toBe(
      false,
    );
    await expect(store.deleteForCollection(COLLECTION)).resolves.toBe(0);
  });

  it('inserts and lists links', async () => {
    const store = await createRuntimeLinkStore(
      await database(),
      writesConfig(true),
    );
    await store.insert([
      { collectionRef: COLLECTION, apiRef: 'api:default/a', createdBy },
      { collectionRef: COLLECTION, apiRef: 'api:default/b', createdBy },
      {
        collectionRef: 'bruno:default/cats',
        apiRef: 'api:default/a',
        createdBy,
      },
    ]);

    expect((await store.listForCollection(COLLECTION)).sort()).toEqual([
      'api:default/a',
      'api:default/b',
    ]);
    const all = await store.listAll();
    expect(all).toHaveLength(3);
    expect(all[0]).toEqual({
      collectionRef: expect.any(String),
      apiRef: expect.any(String),
      createdBy,
      createdAt: expect.any(String),
    });
  });

  it('ignores an empty insert', async () => {
    const store = await createRuntimeLinkStore(
      await database(),
      writesConfig(true),
    );
    await store.insert([]);
    await expect(store.listAll()).resolves.toEqual([]);
  });

  it('stamps one creation time on a batch', async () => {
    const store = await createRuntimeLinkStore(
      await database(),
      writesConfig(true),
    );
    await store.insert([
      { collectionRef: COLLECTION, apiRef: 'api:default/a', createdBy },
      { collectionRef: COLLECTION, apiRef: 'api:default/b', createdBy },
    ]);
    const [first, second] = await store.listAll();
    expect(first.createdAt).toBe(second.createdAt);
  });

  it('rejects a duplicate link with a conflict naming the api', async () => {
    const store = await createRuntimeLinkStore(
      await database(),
      writesConfig(true),
    );
    const link = {
      collectionRef: COLLECTION,
      apiRef: 'api:default/a',
      createdBy,
    };
    await store.insert([link]);
    await expect(store.insert([link])).rejects.toThrow(
      new ConflictError(
        `api:default/a is already linked to ${COLLECTION} in this Backstage instance.`,
      ),
    );
    await expect(
      store.insert([link, { ...link, apiRef: 'api:default/b' }]),
    ).rejects.toThrow(
      `One of those APIs is already linked to ${COLLECTION} in this Backstage instance.`,
    );
  });

  it('rethrows any other insert failure', async () => {
    const store = await createRuntimeLinkStore(
      fakeDatabase({
        hasTable: true,
        createTable: jest.fn().mockResolvedValue(undefined),
        insert: jest.fn().mockRejectedValue(new Error('disk full')),
      }),
      writesConfig(true),
    );
    await expect(
      store.insert([
        { collectionRef: COLLECTION, apiRef: 'api:default/a', createdBy },
      ]),
    ).rejects.toThrow('disk full');
  });

  it('deletes single links and whole collections', async () => {
    const store = await createRuntimeLinkStore(
      await database(),
      writesConfig(true),
    );
    await store.insert([
      { collectionRef: COLLECTION, apiRef: 'api:default/a', createdBy },
      { collectionRef: COLLECTION, apiRef: 'api:default/b', createdBy },
      { collectionRef: COLLECTION, apiRef: 'api:default/c', createdBy },
    ]);
    await expect(store.delete(COLLECTION, 'api:default/x')).resolves.toBe(
      false,
    );
    await expect(store.delete(COLLECTION, 'api:default/a')).resolves.toBe(true);
    await expect(store.deleteForCollection(COLLECTION)).resolves.toBe(2);
    await expect(store.listAll()).resolves.toEqual([]);
  });

  it('ignores writes but still reads when runtime writes are disabled', async () => {
    const db = await database();
    const writer = await createRuntimeLinkStore(db, writesConfig(true));
    await writer.insert([
      { collectionRef: COLLECTION, apiRef: 'api:default/a', createdBy },
    ]);

    const store = await createRuntimeLinkStore(db, writesConfig(false));
    await store.insert([
      { collectionRef: COLLECTION, apiRef: 'api:default/b', createdBy },
    ]);
    await expect(store.delete(COLLECTION, 'api:default/a')).resolves.toBe(
      false,
    );
    await expect(store.deleteForCollection(COLLECTION)).resolves.toBe(0);
    await expect(store.listForCollection(COLLECTION)).resolves.toEqual([
      'api:default/a',
    ]);
    await expect(store.listAll()).resolves.toHaveLength(1);
  });

  it('reuses a table created by another instance', async () => {
    const db = await database();
    await (
      await createRuntimeLinkStore(db, writesConfig(true))
    ).insert([
      { collectionRef: COLLECTION, apiRef: 'api:default/a', createdBy },
    ]);
    const second = await createRuntimeLinkStore(db, writesConfig(true));
    await second.insert([
      { collectionRef: COLLECTION, apiRef: 'api:default/b', createdBy },
    ]);
    await expect(second.listAll()).resolves.toHaveLength(2);
  });

  it('fails when the table cannot be created', async () => {
    const store = await createRuntimeLinkStore(
      fakeDatabase({ hasTable: false }),
      writesConfig(true),
    );
    await expect(
      store.insert([
        { collectionRef: COLLECTION, apiRef: 'api:default/a', createdBy },
      ]),
    ).rejects.toThrow('race');
  });
});
