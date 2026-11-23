import { DatabaseService } from '@backstage/backend-plugin-api';
import { TestDatabases } from '@backstage/backend-test-utils';
import { ConfigReader } from '@backstage/config';
import { ConflictError } from '@backstage/errors';
import { createUiCollectionStore } from './uiCollectionStore';

jest.setTimeout(60_000);

const writesConfig = (allowRuntimeWrites: boolean) =>
  new ConfigReader({ bruno: { allowRuntimeWrites } });

const databases = TestDatabases.create({ ids: ['SQLITE_3'] });

async function database(): Promise<DatabaseService> {
  const knex = await databases.init('SQLITE_3');
  return { getClient: async () => knex };
}

function fakeDatabase(options: {
  hasTable: boolean[];
  createTable?: jest.Mock;
  insert?: jest.Mock;
}): DatabaseService {
  const hasTable = jest.fn();
  for (const value of options.hasTable) {
    hasTable.mockResolvedValueOnce(value);
  }
  const client = Object.assign(
    jest.fn(() => ({ insert: options.insert ?? jest.fn() })),
    {
      schema: {
        hasTable,
        createTable:
          options.createTable ?? jest.fn().mockRejectedValue(new Error('race')),
      },
    },
  );
  return { getClient: async () => client } as unknown as DatabaseService;
}

const row = {
  name: 'Pets',
  title: 'Pets API',
  url: 'https://github.com/o/r/tree/main/pets',
  owner: 'group:default/team',
  partOf: ['api:default/pets', 'api:default/cats'],
  createdBy: 'user:default/jane',
};

describe('createUiCollectionStore', () => {
  it('reads nothing before the table exists', async () => {
    const store = await createUiCollectionStore(
      await database(),
      writesConfig(true),
    );
    await expect(store.getByName('pets')).resolves.toBeNull();
    await expect(store.listAll()).resolves.toEqual([]);
    await expect(store.delete('pets')).resolves.toBe(false);
  });

  it('inserts and reads rows back', async () => {
    const store = await createUiCollectionStore(
      await database(),
      writesConfig(true),
    );
    await store.insert(row);
    await store.insert({
      ...row,
      name: 'cats',
      partOf: undefined as unknown as string[],
    });

    const pets = await store.getByName('PETS');
    expect(pets).toEqual({
      ...row,
      createdAt: expect.any(String),
    });
    expect(new Date(pets!.createdAt).toISOString()).toBe(pets!.createdAt);
    await expect(store.getByName('dogs')).resolves.toBeNull();

    const all = await store.listAll();
    expect(all).toHaveLength(2);
    expect(all.find(r => r.name === 'cats')).toEqual({
      name: 'cats',
      title: 'Pets API',
      url: row.url,
      owner: row.owner,
      partOf: [],
      createdBy: row.createdBy,
      createdAt: expect.any(String),
    });
  });

  it('rejects a duplicate name with a conflict', async () => {
    const store = await createUiCollectionStore(
      await database(),
      writesConfig(true),
    );
    await store.insert(row);
    await expect(store.insert(row)).rejects.toThrow(ConflictError);
  });

  it('rethrows any other insert failure', async () => {
    const store = await createUiCollectionStore(
      fakeDatabase({
        hasTable: [true],
        insert: jest.fn().mockRejectedValue(new Error('disk full')),
      }),
      writesConfig(true),
    );
    await expect(store.insert(row)).rejects.toThrow('disk full');
  });

  it('deletes by name regardless of case', async () => {
    const store = await createUiCollectionStore(
      await database(),
      writesConfig(true),
    );
    await store.insert(row);
    await expect(store.delete('dogs')).resolves.toBe(false);
    await expect(store.delete('PETS')).resolves.toBe(true);
    await expect(store.listAll()).resolves.toEqual([]);
  });

  it('updates the title, owner and partOf by name regardless of case', async () => {
    const store = await createUiCollectionStore(
      await database(),
      writesConfig(true),
    );
    await expect(
      store.update('pets', { title: 'x', partOf: [] }),
    ).resolves.toBe(false);
    await store.insert(row);
    await expect(store.update('PETS', { title: 'Pet Store' })).resolves.toBe(
      true,
    );
    await expect(store.getByName('pets')).resolves.toEqual({
      ...row,
      title: 'Pet Store',
      createdAt: expect.any(String),
    });
    await expect(
      store.update('pets', {
        owner: 'group:default/other',
        partOf: ['api:default/cats'],
      }),
    ).resolves.toBe(true);
    await expect(store.getByName('pets')).resolves.toEqual({
      ...row,
      title: 'Pet Store',
      owner: 'group:default/other',
      partOf: ['api:default/cats'],
      createdAt: expect.any(String),
    });
    await expect(store.update('pets', {})).resolves.toBe(false);
    await expect(
      store.update('dogs', { title: 'Dogs', partOf: [] }),
    ).resolves.toBe(false);
  });

  it('ignores writes but still reads when runtime writes are disabled', async () => {
    const db = await database();
    const writer = await createUiCollectionStore(db, writesConfig(true));
    await writer.insert(row);

    const store = await createUiCollectionStore(db, writesConfig(false));
    await store.insert({ ...row, name: 'cats' });
    await expect(store.delete('pets')).resolves.toBe(false);
    await expect(
      store.update('pets', { title: 'x', partOf: [] }),
    ).resolves.toBe(false);
    expect((await store.listAll()).map(r => r.name)).toEqual(['Pets']);
    await expect(store.getByName('pets')).resolves.not.toBeNull();
  });

  it('reads allowRuntimeWrites on every write', async () => {
    let allowRuntimeWrites = false;
    const config = new ConfigReader({});
    jest
      .spyOn(config, 'getOptionalBoolean')
      .mockImplementation(() => allowRuntimeWrites);
    const store = await createUiCollectionStore(await database(), config);

    await store.insert(row);
    await expect(store.listAll()).resolves.toEqual([]);

    allowRuntimeWrites = true;
    await store.insert(row);
    expect((await store.listAll()).map(r => r.name)).toEqual(['Pets']);
  });

  it('reuses a table created by another instance', async () => {
    const db = await database();
    await (await createUiCollectionStore(db, writesConfig(true))).insert(row);
    const second = await createUiCollectionStore(db, writesConfig(true));
    await second.insert({ ...row, name: 'cats' });
    expect(await second.listAll()).toHaveLength(2);
  });

  it('tolerates losing a create race', async () => {
    const insert = jest.fn().mockResolvedValue(undefined);
    const store = await createUiCollectionStore(
      fakeDatabase({ hasTable: [false, true], insert }),
      writesConfig(true),
    );
    await store.insert(row);
    expect(insert).toHaveBeenCalled();
  });

  it('fails when the table cannot be created', async () => {
    const store = await createUiCollectionStore(
      fakeDatabase({ hasTable: [false, false] }),
      writesConfig(true),
    );
    await expect(store.insert(row)).rejects.toThrow('race');
  });
});
