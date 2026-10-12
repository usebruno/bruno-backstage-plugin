import { mockServices } from '@backstage/backend-test-utils';
import { ConfigReader } from '@backstage/config';
import { JsonObject } from '@backstage/types';
import { SchedulerServiceTaskRunner } from '@backstage/backend-plugin-api';
import { EntityProviderConnection } from '@backstage/plugin-catalog-node';
import { BrunoCollectionEntityProvider } from './BrunoEntityProvider';
import { StoredCollection, StoredCollectionReader } from './types';
import { buildEntity } from './utils';

const LOCATION_KEY = 'bruno-collection:BrunoCollectionEntityProvider';
const notAnError: unknown = 'down';

function row(overrides: Partial<StoredCollection> = {}): StoredCollection {
  return {
    name: 'ui-pets',
    url: 'https://github.com/o/r/tree/main/ui-pets/',
    partOf: [],
    createdBy: 'user:default/a',
    createdAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function setup(
  options: {
    collections?: JsonObject[];
    list?: jest.Mock;
  } = {},
) {
  const logger = mockServices.logger.mock();
  const config = new ConfigReader(
    options.collections ? { bruno: { collections: options.collections } } : {},
  );
  const probe = {
    normalize: jest.fn((url: string) => {
      if (url === 'not-a-url') {
        throw new Error('bad url');
      }
      return url.replace(/\/+$/, '');
    }),
  };
  const taskRunner = {
    run: jest.fn(async ({ fn }: { fn: () => Promise<void> }) => fn()),
  } as unknown as SchedulerServiceTaskRunner & { run: jest.Mock };
  const events = mockServices.events.mock();
  const list = options.list ?? jest.fn().mockResolvedValue([]);
  const storedCollections: StoredCollectionReader = { list };
  const connection = {
    applyMutation: jest.fn(),
    refresh: jest.fn(),
  } as unknown as EntityProviderConnection & { applyMutation: jest.Mock };
  const provider = new BrunoCollectionEntityProvider({
    config,
    logger,
    probe,
    taskRunner,
    events,
    storedCollections,
  });
  return { provider, logger, probe, taskRunner, events, list, connection };
}

function emitted(connection: { applyMutation: jest.Mock }, call = 0) {
  const mutation = connection.applyMutation.mock.calls[call][0];
  expect(mutation.type).toBe('full');
  for (const e of mutation.entities) {
    expect(e.locationKey).toBe(LOCATION_KEY);
  }
  return mutation.entities.map((e: { entity: unknown }) => e.entity);
}

describe('BrunoCollectionEntityProvider', () => {
  it('has a stable provider name', () => {
    expect(setup().provider.getProviderName()).toBe(
      'BrunoCollectionEntityProvider',
    );
  });

  it('refuses to run before it is connected', async () => {
    await expect(setup().provider.run()).rejects.toThrow(
      'BrunoCollectionEntityProvider is not connected',
    );
  });

  it('schedules a run on connect and emits nothing without sources', async () => {
    const { provider, taskRunner, connection, logger } = setup();
    await provider.connect(connection);
    expect(taskRunner.run).toHaveBeenCalledWith({
      id: 'BrunoCollectionEntityProvider',
      fn: expect.any(Function),
    });
    expect(emitted(connection)).toEqual([]);
    expect(logger.info).toHaveBeenCalledWith(
      'BrunoCollectionEntityProvider emitted 0 Bruno entity(ies) ' +
        '(0 from config, 0 from the UI), skipped 0.',
    );
  });

  it('emits config entries first, then stored ones', async () => {
    const { provider, connection, logger } = setup({
      collections: [
        {
          type: 'url',
          name: 'pets',
          title: 'Configured Pets',
          url: 'https://github.com/o/r/tree/main/pets/',
          partOf: 'api:pets',
          owner: 'group:team',
        },
      ],
      list: jest
        .fn()
        .mockResolvedValue([
          row({ title: 'UI Pets', owner: 'group:ui', partOf: ['api:ui'] }),
        ]),
    });
    await provider.connect(connection);
    expect(emitted(connection)).toEqual([
      buildEntity({
        name: 'pets',
        title: 'Configured Pets',
        url: 'https://github.com/o/r/tree/main/pets',
        partOf: ['api:pets'],
        owner: 'group:team',
        origin: 'config',
      }),
      buildEntity({
        name: 'ui-pets',
        title: 'UI Pets',
        url: 'https://github.com/o/r/tree/main/ui-pets',
        partOf: ['api:ui'],
        owner: 'group:ui',
        origin: 'ui',
      }),
    ]);
    expect(logger.info).toHaveBeenCalledWith(
      'BrunoCollectionEntityProvider emitted 2 Bruno entity(ies) ' +
        '(1 from config, 1 from the UI), skipped 0.',
    );
  });

  it.each([new Error('down'), notAnError])(
    'skips the whole refresh when the first store read fails: %p',
    async failure => {
      const { provider, connection, logger } = setup({
        collections: [{ type: 'url', name: 'pets', url: 'https://x/pets' }],
        list: jest.fn().mockRejectedValue(failure),
      });
      await provider.connect(connection);
      expect(connection.applyMutation).not.toHaveBeenCalled();
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining('SKIPPING this refresh entirely'),
        expect.objectContaining({ message: 'down' }),
      );
    },
  );

  it.each([new Error('down'), notAnError])(
    'emits the last stored set when a later read fails: %p',
    async failure => {
      const list = jest
        .fn()
        .mockResolvedValueOnce([row()])
        .mockRejectedValueOnce(failure);
      const { provider, connection, logger } = setup({ list });
      await provider.connect(connection);
      await provider.run();
      expect(emitted(connection, 1)).toEqual(emitted(connection, 0));
      expect(emitted(connection, 1)).toHaveLength(1);
      expect(logger.warn).toHaveBeenCalledWith(
        'BrunoCollectionEntityProvider could not read the UI-created ' +
          'collections; emitting the last set this process read successfully.',
        expect.objectContaining({ message: 'down' }),
      );
    },
  );

  it('skips entries whose url cannot be normalized', async () => {
    const { provider, connection, logger } = setup({
      collections: [{ type: 'url', name: 'pets', url: 'not-a-url' }],
    });
    await provider.connect(connection);
    expect(emitted(connection)).toEqual([]);
    expect(logger.error).toHaveBeenCalledWith(
      'Bruno collection "not-a-url": not a usable URL: bad url; skipping.',
    );
    expect(logger.info).toHaveBeenCalledWith(
      expect.stringContaining('skipped 1.'),
    );
  });

  it.each(['My Pets', 'a'.repeat(64), '-pets', 'pets!'])(
    'skips an invalid entity name %p',
    async name => {
      const { provider, connection, logger } = setup({
        list: jest.fn().mockResolvedValue([row({ name })]),
      });
      await provider.connect(connection);
      expect(emitted(connection)).toEqual([]);
      expect(logger.error).toHaveBeenCalledWith(
        expect.stringContaining(
          `(added from the Bruno UI): "${name}" is not a valid entity name`,
        ),
      );
    },
  );

  it('skips a later entry whose name collides case-insensitively', async () => {
    const { provider, connection, logger } = setup({
      collections: [{ type: 'url', name: 'Pets', url: 'https://x/a' }],
      list: jest
        .fn()
        .mockResolvedValue([row({ name: 'pets', url: 'https://x/b' })]),
    });
    await provider.connect(connection);
    const entities = emitted(connection);
    expect(entities).toHaveLength(1);
    expect(entities[0].spec.url).toBe('https://x/a');
    expect(logger.error).toHaveBeenCalledWith(
      'Bruno collection https://x/b (added from the Bruno UI): entity name ' +
        '"pets" is already used by https://x/a (app-config.yaml); skipping. ' +
        'Remove the collection from the Bruno dashboard and add it again ' +
        'under a different name, or set `name:` on the bruno.collections entry.',
    );
  });

  it('allows the same url under different names', async () => {
    const { provider, connection } = setup({
      collections: [
        { type: 'url', name: 'a', url: 'https://x/pets' },
        { type: 'url', name: 'b', url: 'https://x/pets' },
      ],
    });
    await provider.connect(connection);
    expect(
      emitted(connection).map(
        (e: { metadata: { name: string } }) => e.metadata.name,
      ),
    ).toEqual(['a', 'b']);
  });

  it('refreshes when a UI collection change is published', async () => {
    const { provider, events, connection, list } = setup();
    await provider.connect(connection);
    expect(events.subscribe).toHaveBeenCalledWith({
      id: 'BrunoCollectionEntityProvider',
      topics: ['bruno.collections'],
      onEvent: expect.any(Function),
    });
    list.mockResolvedValue([row()]);
    await events.subscribe.mock.calls[0][0].onEvent({
      topic: 'bruno.collections',
      eventPayload: { name: 'ui-pets' },
    });
    expect(emitted(connection, 1)).toHaveLength(1);
  });

  it('runs once more when a refresh is requested mid-run', async () => {
    const { provider, connection, list } = setup();
    await provider.connect(connection);
    let release!: () => void;
    list
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            release = () => resolve([]);
          }),
      )
      .mockResolvedValue([row()]);
    const calls = [provider.refresh(), provider.refresh(), provider.refresh()];
    release();
    await Promise.all(calls);
    expect(list).toHaveBeenCalledTimes(3);
    expect(connection.applyMutation).toHaveBeenCalledTimes(3);
    expect(emitted(connection, 2)).toHaveLength(1);
  });

  it('logs a failed refresh instead of throwing', async () => {
    const { provider, connection, logger } = setup();
    connection.applyMutation.mockRejectedValue(new Error('db down'));
    await expect(provider.connect(connection)).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith(
      'BrunoCollectionEntityProvider refresh failed',
      expect.objectContaining({ message: 'db down' }),
    );
  });
});
