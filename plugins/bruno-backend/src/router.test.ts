import express from 'express';
import request from 'supertest';
import { ConfigReader } from '@backstage/config';
import { JsonObject } from '@backstage/types';
import { Entity } from '@backstage/catalog-model';
import { mockCredentials, mockServices } from '@backstage/backend-test-utils';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import {
  AuthorizePermissionRequest,
  AuthorizeResult,
  DefinitivePolicyDecision,
} from '@backstage/plugin-permission-common';
import { createRouter } from './router';
import { UiCollectionStore } from './store/uiCollectionStore';
import { RuntimeLinkStore } from './store/runtimeLinksStore';

const USER = 'user:default/mock';
const notAnError: unknown = 'down';

function api(name: string): Entity {
  return {
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'API',
    metadata: { name },
    spec: {},
  };
}

function bruno(
  spec?: JsonObject,
  metadata: Partial<Entity['metadata']> = {},
): Entity {
  return {
    apiVersion: 'usebruno.com/v1alpha1',
    kind: 'Bruno',
    metadata: { name: 'pets', ...metadata },
    ...(spec && { spec }),
  };
}

async function setup(
  options: { allowRuntimeWrites?: boolean; bruno?: JsonObject } = {},
) {
  const logger = mockServices.logger.mock();
  const config = new ConfigReader({
    app: { baseUrl: 'http://localhost:3000' },
    bruno: {
      allowRuntimeWrites: options.allowRuntimeWrites ?? true,
      collections: [
        { type: 'url', name: 'Configured', url: 'https://x/configured' },
        { type: 'url', name: 'other', url: 'https://x/other' },
      ],
      ...options.bruno,
    },
  });
  const catalog = catalogServiceMock.mock({
    getEntityByRef: jest.fn().mockResolvedValue(undefined),
    getEntitiesByRefs: jest.fn().mockResolvedValue({ items: [] }),
    refreshEntity: jest.fn().mockResolvedValue(undefined),
    addLocation: jest.fn().mockResolvedValue({}),
  });
  const probe = {
    normalize: jest.fn((url: string) => url.replace(/\/+$/, '')),
    probe: jest.fn().mockResolvedValue({
      format: 'bru',
      manifestPath: 'bruno.json',
      rootPrefix: '',
    }),
    readCollection: jest.fn(),
  };
  const uiCollectionStore = {
    insert: jest.fn().mockResolvedValue(undefined),
    getByName: jest.fn().mockResolvedValue(null),
    update: jest.fn().mockResolvedValue(true),
    listAll: jest.fn().mockResolvedValue([]),
    delete: jest.fn().mockResolvedValue(true),
  } satisfies UiCollectionStore;
  const permissions = mockServices.permissions.mock({
    authorize: jest.fn(
      async (
        requests: AuthorizePermissionRequest[],
      ): Promise<DefinitivePolicyDecision[]> =>
        requests.map(() => ({ result: AuthorizeResult.ALLOW })),
    ),
  });
  const runtimeLinksStore = {
    insert: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(true),
    deleteForCollection: jest.fn().mockResolvedValue(0),
    listForCollection: jest.fn().mockResolvedValue([]),
    listAll: jest.fn().mockResolvedValue([]),
  } satisfies RuntimeLinkStore;
  const events = mockServices.events.mock();

  const router = await createRouter(
    mockServices.httpAuth(),
    mockServices.auth(),
    permissions,
    logger,
    config,
    catalog,
    probe,
    uiCollectionStore,
    runtimeLinksStore,
    events,
  );
  const app = express().use(router);
  return {
    app,
    events,
    logger,
    permissions,
    catalog,
    probe,
    uiCollectionStore,
    runtimeLinksStore,
  };
}

function deny(permissions: ReturnType<typeof mockServices.permissions.mock>) {
  permissions.authorize.mockResolvedValue([{ result: AuthorizeResult.DENY }]);
}

const validBody = {
  name: 'pets',
  title: 'Pets',
  url: 'https://github.com/o/r/tree/main/pets/',
};

describe('createRouter', () => {
  describe('GET /health', () => {
    it('reports ok', async () => {
      const { app } = await setup();
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'ok' });
    });
  });

  describe('GET /collections', () => {
    it('lists the stored collections', async () => {
      const { app, uiCollectionStore } = await setup();
      uiCollectionStore.listAll.mockResolvedValue([{ name: 'pets' }]);
      const res = await request(app).get('/collections');
      expect(res.body).toEqual({
        collections: [{ name: 'pets' }],
      });
    });

    it('skips the permission check when nothing is stored', async () => {
      const { app, permissions } = await setup();
      const res = await request(app).get('/collections');
      expect(res.body).toEqual({ collections: [] });
      expect(permissions.authorize).not.toHaveBeenCalled();
    });

    it('drops the collections the caller may not read', async () => {
      const { app, permissions, uiCollectionStore } = await setup();
      uiCollectionStore.listAll.mockResolvedValue([
        { name: 'Pets' },
        { name: 'secret' },
      ]);
      permissions.authorize.mockResolvedValue([
        { result: AuthorizeResult.ALLOW },
        { result: AuthorizeResult.DENY },
      ]);
      const res = await request(app).get('/collections');
      expect(res.body.collections).toEqual([{ name: 'Pets' }]);
      expect(permissions.authorize).toHaveBeenCalledWith(
        [
          {
            permission: expect.objectContaining({
              name: 'catalog.entity.read',
            }),
            resourceRef: 'bruno:default/pets',
          },
          {
            permission: expect.objectContaining({
              name: 'catalog.entity.read',
            }),
            resourceRef: 'bruno:default/secret',
          },
        ],
        { credentials: expect.anything() },
      );
    });
  });

  describe('POST /collections', () => {
    it('is forbidden when runtime writes are disabled', async () => {
      const { app, uiCollectionStore } = await setup({
        allowRuntimeWrites: false,
      });
      const res = await request(app).post('/collections').send(validBody);
      expect(res.status).toBe(403);
      expect(res.body.error.message).toBe(
        "Adding a collection in this Backstage instance is disabled. Record this in the collection's catalog-info.yaml.",
      );
      expect(uiCollectionStore.insert).not.toHaveBeenCalled();
    });

    it('requires a user', async () => {
      const { app } = await setup();
      const res = await request(app)
        .post('/collections')
        .set('Authorization', mockCredentials.service.header())
        .send(validBody);
      expect(res.status).toBe(403);
    });

    it('is forbidden without the create permission', async () => {
      const { app, permissions, uiCollectionStore } = await setup();
      deny(permissions);
      const res = await request(app).post('/collections').send(validBody);
      expect(res.status).toBe(403);
      expect(res.body.error.message).toBe(
        'You are not allowed to add Bruno collections.',
      );
      expect(permissions.authorize).toHaveBeenCalledWith(
        [
          {
            permission: expect.objectContaining({
              name: 'bruno.collection.create',
            }),
          },
        ],
        { credentials: expect.anything() },
      );
      expect(uiCollectionStore.insert).not.toHaveBeenCalled();
    });

    it.each([
      [{ ...validBody, url: undefined }, 'A collection url is required.'],
      [{ ...validBody, url: '  ' }, 'A collection url is required.'],
      [{ ...validBody, name: 5 }, 'An entity name is required.'],
      [{ ...validBody, name: ' ' }, 'An entity name is required.'],
      [
        { ...validBody, name: 'My Pets' },
        '"My Pets" is not a valid entity name. Use up to 63 letters, digits, dashes, underscores and dots, starting and ending with a letter or digit.',
      ],
      [
        { ...validBody, name: 'a'.repeat(64) },
        expect.stringMatching(/is not a valid entity name/),
      ],
      [{ ...validBody, title: undefined }, 'An entity title is required.'],
      [{ ...validBody, title: '  ' }, 'An entity title is required.'],
      [
        { ...validBody, title: 't'.repeat(256) },
        'A title is at most 255 characters.',
      ],
      [{ ...validBody, owner: 5 }, 'An owner entity reference is required.'],
      [
        { ...validBody, partOf: 'api:a' },
        '`partOf` must be a list of API entity references.',
      ],
    ])('rejects invalid input %#', async (body, message) => {
      const { app } = await setup();
      const res = await request(app).post('/collections').send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.message).toEqual(message);
    });

    it('rejects a url that cannot be normalized', async () => {
      const { app, probe } = await setup();
      probe.normalize.mockImplementation(() => {
        throw new Error('bad url');
      });
      const res = await request(app).post('/collections').send(validBody);
      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe(
        'Backstage could not use this URL: bad url',
      );
    });

    it('rejects a url that cannot be read', async () => {
      const { app, probe } = await setup();
      probe.probe.mockRejectedValue(new Error('404'));
      const res = await request(app).post('/collections').send(validBody);
      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe(
        'Backstage could not read this URL: 404',
      );
    });

    it('rejects a folder without a manifest', async () => {
      const { app, probe } = await setup();
      probe.probe.mockResolvedValue(null);
      const res = await request(app).post('/collections').send(validBody);
      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe(
        'No bruno.json or opencollection.yml found at https://github.com/o/r/tree/main/pets. Point at the folder that holds the collection.',
      );
    });

    it('rejects one unknown partOf api', async () => {
      const { app, catalog } = await setup();
      catalog.getEntitiesByRefs.mockResolvedValue({
        items: [api('a'), undefined],
      });
      const res = await request(app)
        .post('/collections')
        .send({ ...validBody, partOf: ['a', 'b'] });
      expect(res.status).toBe(404);
      expect(res.body.error.message).toBe(
        "`api:default/b` does not exist in the catalog, so it cannot be listed in this collection's `partOf`.",
      );
    });

    it('rejects several unknown partOf apis', async () => {
      const { app } = await setup();
      const res = await request(app)
        .post('/collections')
        .send({ ...validBody, partOf: ['a', 'b'] });
      expect(res.status).toBe(404);
      expect(res.body.error.message).toBe(
        "`api:default/a` and `api:default/b` do not exist in the catalog, so they cannot be listed in this collection's `partOf`.",
      );
    });

    it('rejects a name already added from the UI', async () => {
      const { app, uiCollectionStore } = await setup();
      uiCollectionStore.getByName.mockResolvedValue({ url: 'https://x/p' });
      const res = await request(app).post('/collections').send(validBody);
      expect(res.status).toBe(409);
      expect(res.body.error.message).toBe(
        'A collection named "pets" has already been added from the Bruno UI (https://x/p). Pick a different name.',
      );
    });

    it('rejects a name already in the catalog, checked as the plugin', async () => {
      const { app, catalog, uiCollectionStore } = await setup();
      catalog.getEntityByRef.mockResolvedValue(bruno());
      const res = await request(app).post('/collections').send(validBody);
      expect(res.status).toBe(409);
      expect(res.body.error.message).toBe(
        'bruno:default/pets already exists in the catalog. Pick a different name.',
      );
      expect(catalog.getEntityByRef).toHaveBeenCalledWith(
        'bruno:default/pets',
        {
          credentials: expect.objectContaining({
            principal: expect.objectContaining({ type: 'service' }),
          }),
        },
      );
      expect(uiCollectionStore.insert).not.toHaveBeenCalled();
    });

    it('rejects a name used in app-config regardless of case', async () => {
      const { app } = await setup();
      const res = await request(app)
        .post('/collections')
        .send({ ...validBody, name: 'configured' });
      expect(res.status).toBe(409);
      expect(res.body.error.message).toContain(
        'is already defined in app-config.yaml (https://x/configured)',
      );
    });

    it('stores a valid collection', async () => {
      const { app, catalog, uiCollectionStore, events } = await setup();
      catalog.getEntitiesByRefs.mockResolvedValue({ items: [api('a')] });
      const res = await request(app)
        .post('/collections')
        .send({ ...validBody, owner: 'Team', partOf: ['a'] });
      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        name: 'pets',
        title: 'Pets',
        namespace: 'default',
        entityRef: 'bruno:default/pets',
        url: 'https://github.com/o/r/tree/main/pets',
      });
      expect(uiCollectionStore.insert).toHaveBeenCalledWith({
        name: 'pets',
        title: 'Pets',
        url: 'https://github.com/o/r/tree/main/pets',
        owner: 'group:default/team',
        partOf: ['api:default/a'],
        createdBy: USER,
      });
      expect(events.publish).toHaveBeenCalledWith({
        topic: 'bruno.collections',
        eventPayload: { name: 'pets' },
      });
    });

    it('still creates the collection when the event cannot be published', async () => {
      const { app, events, logger } = await setup({
        bruno: { collections: [] },
      });
      events.publish.mockRejectedValue(new Error('bus down'));
      const res = await request(app).post('/collections').send(validBody);
      expect(res.status).toBe(201);
      expect(logger.warn).toHaveBeenCalledWith(
        'Could not announce the change to the UI collection "pets"; the ' +
          "catalog picks it up on the Bruno provider's next scheduled refresh.",
        expect.any(Error),
      );
    });

    it('skips the catalog lookup without partOf', async () => {
      const { app, catalog, uiCollectionStore } = await setup({
        bruno: { collections: [] },
      });
      const res = await request(app).post('/collections').send(validBody);
      expect(res.status).toBe(201);
      expect(catalog.getEntitiesByRefs).not.toHaveBeenCalled();
      expect(uiCollectionStore.insert).toHaveBeenCalledWith(
        expect.objectContaining({ owner: undefined, partOf: [] }),
      );
    });
  });

  describe('POST /collections/probe', () => {
    it('probes without the create permission', async () => {
      const { app, permissions, probe } = await setup();
      deny(permissions);
      probe.probe.mockResolvedValue(null);
      const res = await request(app)
        .post('/collections/probe')
        .send({ url: 'https://x/p' });
      expect(res.status).toBe(200);
      expect(permissions.authorize).not.toHaveBeenCalled();
    });

    it('requires a user', async () => {
      const { app } = await setup();
      const res = await request(app)
        .post('/collections/probe')
        .set('Authorization', mockCredentials.service.header())
        .send({ url: 'https://x/p' });
      expect(res.status).toBe(403);
    });

    it('requires a url', async () => {
      const { app } = await setup();
      const res = await request(app).post('/collections/probe').send({});
      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe('A collection url is required.');
    });

    it('reports an unreadable url', async () => {
      const { app, probe, logger } = await setup();
      probe.probe.mockRejectedValue(new Error('denied'));
      const res = await request(app)
        .post('/collections/probe')
        .send({ url: 'https://x/p' });
      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        found: false,
        reason: 'unreadable',
        message: 'denied',
      });
      expect(logger.info).toHaveBeenCalledWith(
        'Bruno collection probe failed for https://x/p: denied',
      );
    });

    it('reports a missing manifest', async () => {
      const { app, probe } = await setup();
      probe.probe.mockResolvedValue(null);
      const res = await request(app)
        .post('/collections/probe')
        .send({ url: 'https://x/p' });
      expect(res.body).toEqual({ found: false, reason: 'no-manifest' });
    });

    it('returns the manifest metadata', async () => {
      const { app, probe } = await setup();
      probe.probe.mockResolvedValueOnce({
        format: 'opencollection',
        manifestPath: 'opencollection.yml',
        name: 'pets',
        version: '1',
        description: 'Pets',
      });
      const full = await request(app)
        .post('/collections/probe')
        .send({ url: 'https://x/p' });
      expect(full.body).toEqual({
        found: true,
        manifest: {
          format: 'opencollection',
          manifestPath: 'opencollection.yml',
          name: 'pets',
          version: '1',
          description: 'Pets',
        },
      });

      const bare = await request(app)
        .post('/collections/probe')
        .send({ url: 'https://x/p' });
      expect(bare.body).toEqual({
        found: true,
        manifest: {
          format: 'bru',
          manifestPath: 'bruno.json',
          rootPrefix: '',
        },
      });
    });
  });

  describe('DELETE /collections/:name', () => {
    it('is forbidden without the delete permission on the entity', async () => {
      const { app, permissions, uiCollectionStore } = await setup();
      deny(permissions);
      const res = await request(app).delete('/collections/Pets');
      expect(res.status).toBe(403);
      expect(res.body.error.message).toBe(
        'You are not allowed to delete the collection "Pets".',
      );
      expect(permissions.authorize).toHaveBeenCalledWith(
        [
          {
            permission: expect.objectContaining({
              name: 'bruno.collection.delete',
            }),
            resourceRef: 'bruno:default/pets',
          },
        ],
        { credentials: expect.anything() },
      );
      expect(uiCollectionStore.delete).not.toHaveBeenCalled();
    });

    it('is forbidden when runtime writes are disabled', async () => {
      const { app, uiCollectionStore } = await setup({
        allowRuntimeWrites: false,
      });
      const res = await request(app).delete('/collections/pets');
      expect(res.status).toBe(403);
      expect(uiCollectionStore.delete).not.toHaveBeenCalled();
    });

    it('reports a collection that was not added from the UI', async () => {
      const { app, uiCollectionStore } = await setup();
      uiCollectionStore.delete.mockResolvedValue(false);
      const res = await request(app).delete('/collections/pets');
      expect(res.status).toBe(404);
      expect(res.body.error.message).toContain(
        'No collection named "pets" was added from the Bruno UI.',
      );
    });

    it('deletes the collection and its links', async () => {
      const { app, runtimeLinksStore, logger, events } = await setup();
      runtimeLinksStore.deleteForCollection.mockResolvedValue(2);
      const res = await request(app).delete('/collections/Pets');
      expect(res.body).toEqual({
        deleted: true,
        name: 'Pets',
      });
      expect(events.publish).toHaveBeenCalledWith({
        topic: 'bruno.collections',
        eventPayload: { name: 'Pets' },
      });
      expect(runtimeLinksStore.deleteForCollection).toHaveBeenCalledWith(
        'bruno:default/pets',
      );
      expect(logger.info).toHaveBeenCalledWith(
        'Removed 2 runtime link(s) along with the UI collection "Pets".',
      );
    });

    it('does not log when there were no links', async () => {
      const { app, logger } = await setup();
      const res = await request(app).delete('/collections/pets');
      expect(res.status).toBe(200);
      expect(logger.info).not.toHaveBeenCalled();
    });

    it.each([new Error('down'), notAnError])(
      'still succeeds when the links cannot be removed: %p',
      async failure => {
        const { app, runtimeLinksStore, logger } = await setup();
        runtimeLinksStore.deleteForCollection.mockRejectedValue(failure);
        const res = await request(app).delete('/collections/pets');
        expect(res.status).toBe(200);
        expect(logger.warn).toHaveBeenCalledWith(
          expect.stringContaining('could not remove its runtime links'),
          expect.objectContaining({ message: 'down' }),
        );
      },
    );
  });

  describe('POST /collections/:name/update', () => {
    const stored = {
      name: 'Pets',
      title: 'Pets',
      url: 'https://x/pets',
      owner: 'group:default/team',
      partOf: ['api:default/cats', 'api:default/dogs'],
      createdBy: USER,
      createdAt: '2026-10-01T00:00:00.000Z',
    };

    async function setupStored() {
      const ctx = await setup();
      ctx.uiCollectionStore.getByName.mockResolvedValue(stored);
      ctx.runtimeLinksStore.listForCollection.mockResolvedValue([
        'api:default/birds',
      ]);
      ctx.catalog.getEntitiesByRefs.mockImplementation(
        async ({ entityRefs }: { entityRefs: string[] }) => ({
          items: entityRefs.map(ref => api(ref.split('/')[1])),
        }),
      );
      return ctx;
    }

    it('is forbidden when runtime writes are disabled', async () => {
      const { app, uiCollectionStore } = await setup({
        allowRuntimeWrites: false,
      });
      const res = await request(app)
        .post('/collections/pets/update')
        .send({ title: 'New' });
      expect(res.status).toBe(403);
      expect(uiCollectionStore.update).not.toHaveBeenCalled();
    });

    it('is forbidden without the update permission on the entity', async () => {
      const { app, permissions, uiCollectionStore } = await setup();
      deny(permissions);
      const res = await request(app)
        .post('/collections/Pets/update')
        .send({ title: 'New' });
      expect(res.status).toBe(403);
      expect(res.body.error.message).toBe(
        'You are not allowed to update the collection "Pets".',
      );
      expect(permissions.authorize).toHaveBeenCalledWith(
        [
          {
            permission: expect.objectContaining({
              name: 'bruno.collection.update',
            }),
            resourceRef: 'bruno:default/pets',
          },
        ],
        { credentials: expect.anything() },
      );
      expect(uiCollectionStore.update).not.toHaveBeenCalled();
    });

    it('reports a collection that was not added from the UI', async () => {
      const { app } = await setup();
      const res = await request(app)
        .post('/collections/pets/update')
        .send({ title: 'New' });
      expect(res.status).toBe(404);
      expect(res.body.error.message).toContain(
        'No collection named "pets" was added from the Bruno UI.',
      );
    });

    it('rejects an invalid title', async () => {
      const { app, uiCollectionStore } = await setupStored();
      const res = await request(app)
        .post('/collections/pets/update')
        .send({ title: ' ' });
      expect(res.status).toBe(400);
      expect(uiCollectionStore.update).not.toHaveBeenCalled();
    });

    it('updates the title and owner without touching links', async () => {
      const { app, uiCollectionStore, runtimeLinksStore, events, catalog } =
        await setupStored();
      const res = await request(app)
        .post('/collections/pets/update')
        .send({ title: 'Pet Store', owner: 'group:default/other' });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        updated: true,
        name: 'Pets',
        entityRef: 'bruno:default/pets',
        title: 'Pet Store',
        owner: 'group:default/other',
        partOf: ['api:default/cats', 'api:default/dogs', 'api:default/birds'],
        linked: [],
        unlinked: [],
        refreshRequested: false,
      });
      expect(uiCollectionStore.update).toHaveBeenCalledWith('Pets', {
        title: 'Pet Store',
        owner: 'group:default/other',
      });
      expect(runtimeLinksStore.insert).toHaveBeenCalledWith([]);
      expect(runtimeLinksStore.delete).not.toHaveBeenCalled();
      expect(events.publish).toHaveBeenCalledWith({
        topic: 'bruno.collections',
        eventPayload: { name: 'Pets' },
      });
      expect(catalog.refreshEntity).not.toHaveBeenCalled();
    });

    it('skips the write when the title and owner are unchanged', async () => {
      const { app, uiCollectionStore, events } = await setupStored();
      const res = await request(app)
        .post('/collections/pets/update')
        .send({ title: 'Pets', owner: 'group:default/team' });
      expect(res.status).toBe(200);
      expect(uiCollectionStore.update).not.toHaveBeenCalled();
      expect(events.publish).not.toHaveBeenCalled();
    });

    it('clears the owner', async () => {
      const { app, uiCollectionStore } = await setupStored();
      const res = await request(app)
        .post('/collections/pets/update')
        .send({ owner: null });
      expect(res.status).toBe(200);
      expect(res.body.owner).toBeUndefined();
      expect(uiCollectionStore.update).toHaveBeenCalledWith('Pets', {
        owner: null,
      });
    });

    it('links new APIs and unlinks removed ones from both stores', async () => {
      const { app, uiCollectionStore, runtimeLinksStore, catalog, events } =
        await setupStored();
      const res = await request(app)
        .post('/collections/pets/update')
        .send({ partOf: ['api:default/cats', 'frogs'] });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        partOf: ['api:default/cats', 'api:default/frogs'],
        linked: ['api:default/frogs'],
        unlinked: ['api:default/dogs', 'api:default/birds'],
        refreshRequested: true,
      });
      expect(uiCollectionStore.update).toHaveBeenCalledWith('Pets', {
        partOf: ['api:default/cats'],
      });
      expect(runtimeLinksStore.insert).toHaveBeenCalledWith([
        {
          collectionRef: 'bruno:default/pets',
          apiRef: 'api:default/frogs',
          createdBy: USER,
        },
      ]);
      expect(runtimeLinksStore.delete).toHaveBeenCalledTimes(1);
      expect(runtimeLinksStore.delete).toHaveBeenCalledWith(
        'bruno:default/pets',
        'api:default/birds',
      );
      expect(events.publish).toHaveBeenCalled();
      expect(catalog.refreshEntity).toHaveBeenCalledWith('bruno:default/pets', {
        credentials: expect.anything(),
      });
    });

    it('only refreshes when the row is unchanged', async () => {
      const { app, uiCollectionStore, events, catalog } = await setupStored();
      const res = await request(app)
        .post('/collections/pets/update')
        .send({
          partOf: ['api:default/cats', 'api:default/dogs', 'api:default/owls'],
        });
      expect(res.status).toBe(200);
      expect(uiCollectionStore.update).not.toHaveBeenCalled();
      expect(events.publish).not.toHaveBeenCalled();
      expect(catalog.refreshEntity).toHaveBeenCalled();
    });

    it('rejects links to APIs missing from the catalog', async () => {
      const { app, catalog, uiCollectionStore, runtimeLinksStore } =
        await setupStored();
      catalog.getEntitiesByRefs.mockResolvedValue({ items: [undefined] });
      const res = await request(app)
        .post('/collections/pets/update')
        .send({ partOf: ['api:default/ghost'] });
      expect(res.status).toBe(404);
      expect(uiCollectionStore.update).not.toHaveBeenCalled();
      expect(runtimeLinksStore.insert).not.toHaveBeenCalled();
    });

    it.each([
      [
        'bruno.link.create',
        {
          partOf: [
            'api:default/cats',
            'api:default/dogs',
            'api:default/birds',
            'api:default/owls',
          ],
        },
      ],
      ['bruno.link.delete', { partOf: [] }],
    ])('requires %s for the link changes', async (permission, body) => {
      const { app, permissions, uiCollectionStore } = await setupStored();
      permissions.authorize.mockImplementation(async requests =>
        requests.map(r => ({
          result:
            r.permission.name === permission
              ? AuthorizeResult.DENY
              : AuthorizeResult.ALLOW,
        })),
      );
      const res = await request(app)
        .post('/collections/pets/update')
        .send(body);
      expect(res.status).toBe(403);
      expect(uiCollectionStore.update).not.toHaveBeenCalled();
    });
  });

  describe('GET /links', () => {
    it('lists links for services', async () => {
      const { app, runtimeLinksStore } = await setup();
      runtimeLinksStore.listAll.mockResolvedValue([{ apiRef: 'a' }]);
      const res = await request(app)
        .get('/links')
        .set('Authorization', mockCredentials.service.header());
      expect(res.body).toEqual({ links: [{ apiRef: 'a' }] });
    });

    it('rejects users', async () => {
      const { app } = await setup();
      const res = await request(app).get('/links');
      expect(res.status).toBe(403);
    });

    it('lists one collection when asked', async () => {
      const { app, runtimeLinksStore } = await setup();
      runtimeLinksStore.listForCollection.mockResolvedValue(['api:default/a']);
      const res = await request(app)
        .get('/links?collection=Pets')
        .set('Authorization', mockCredentials.service.header());
      expect(res.body).toEqual({ apiRefs: ['api:default/a'] });
      expect(runtimeLinksStore.listForCollection).toHaveBeenCalledWith(
        'bruno:default/pets',
      );
      expect(runtimeLinksStore.listAll).not.toHaveBeenCalled();
    });

    it('rejects an unusable collection ref', async () => {
      const { app } = await setup();
      const res = await request(app)
        .get('/links?collection=')
        .set('Authorization', mockCredentials.service.header());
      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe(
        'A Bruno collection entity reference is required.',
      );
    });
  });

  describe('POST /links', () => {
    const body = { collectionRef: 'pets', apiRefs: ['a', 'b'] };

    it('is forbidden when runtime writes are disabled', async () => {
      const { app } = await setup({ allowRuntimeWrites: false });
      const res = await request(app).post('/links').send(body);
      expect(res.status).toBe(403);
    });

    it('validates the collection and api refs', async () => {
      const { app } = await setup();
      const noCollection = await request(app).post('/links').send({});
      expect(noCollection.body.error.message).toBe(
        'A Bruno collection entity reference is required.',
      );
      const noApis = await request(app)
        .post('/links')
        .send({ collectionRef: 'pets', apiRefs: [] });
      expect(noApis.body.error.message).toBe(
        'At least one API entity reference is required.',
      );
    });

    it('is forbidden without the link permission on the collection', async () => {
      const { app, permissions, catalog, runtimeLinksStore } = await setup();
      deny(permissions);
      const res = await request(app).post('/links').send(body);
      expect(res.status).toBe(403);
      expect(res.body.error.message).toBe(
        'You are not allowed to link APIs to bruno:default/pets.',
      );
      expect(permissions.authorize).toHaveBeenCalledWith(
        [
          {
            permission: expect.objectContaining({ name: 'bruno.link.create' }),
            resourceRef: 'bruno:default/pets',
          },
        ],
        { credentials: expect.anything() },
      );
      expect(catalog.getEntityByRef).not.toHaveBeenCalled();
      expect(runtimeLinksStore.insert).not.toHaveBeenCalled();
    });

    it('rejects a collection missing from the catalog', async () => {
      const { app } = await setup();
      const res = await request(app).post('/links').send(body);
      expect(res.status).toBe(404);
      expect(res.body.error.message).toContain(
        'No entity bruno:default/pets exists in the catalog',
      );
    });

    it('rejects an entity that is not a Bruno collection', async () => {
      const { app, catalog } = await setup();
      catalog.getEntityByRef.mockResolvedValue(api('pets'));
      const res = await request(app)
        .post('/links')
        .send({ ...body, collectionRef: 'api:pets' });
      expect(res.status).toBe(400);
      expect(res.body.error.message).toContain(
        'api:default/pets is a API entity, not a Bruno collection.',
      );
    });

    it('rejects unknown apis', async () => {
      const { app, catalog } = await setup();
      catalog.getEntityByRef.mockResolvedValue(bruno());
      catalog.getEntitiesByRefs.mockResolvedValueOnce({
        items: [api('a'), undefined],
      });
      const one = await request(app).post('/links').send(body);
      expect(one.status).toBe(404);
      expect(one.body.error.message).toBe(
        '`api:default/b` does not exist in the catalog, so linking would produce a relation pointing at nothing.',
      );
      const both = await request(app).post('/links').send(body);
      expect(both.body.error.message).toContain(
        '`api:default/a` and `api:default/b` do not exist',
      );
    });

    it('rejects apis already declared in spec.partOf', async () => {
      const { app, catalog } = await setup();
      catalog.getEntitiesByRefs.mockResolvedValue({
        items: [api('a'), api('b')],
      });
      catalog.getEntityByRef.mockResolvedValueOnce(
        bruno({ partOf: ['A', 5, '', 'api:default/', 'c'] }),
      );
      const one = await request(app).post('/links').send(body);
      expect(one.status).toBe(409);
      expect(one.body.error.message).toBe(
        "`api:default/a` is already listed in bruno:default/pets's `spec.partOf`, so the link is declared in source control. There is nothing to add here.",
      );

      catalog.getEntityByRef.mockResolvedValueOnce(
        bruno({ partOf: ['a', 'b'] }),
      );
      const both = await request(app).post('/links').send(body);
      expect(both.body.error.message).toContain('are already listed');
    });

    it('rejects apis already linked at runtime', async () => {
      const { app, catalog, runtimeLinksStore } = await setup();
      catalog.getEntitiesByRefs.mockResolvedValue({
        items: [api('a'), api('b')],
      });
      catalog.getEntityByRef.mockResolvedValue(bruno({ partOf: 'a' }));
      runtimeLinksStore.listForCollection.mockResolvedValueOnce([
        'api:default/b',
      ]);
      const one = await request(app).post('/links').send(body);
      expect(one.status).toBe(409);
      expect(one.body.error.message).toBe(
        '`api:default/b` is already linked to bruno:default/pets in this Backstage instance.',
      );

      runtimeLinksStore.listForCollection.mockResolvedValueOnce([
        'api:default/a',
        'api:default/b',
      ]);
      const both = await request(app).post('/links').send(body);
      expect(both.body.error.message).toContain('are already linked');
    });

    it('stores the links and requests a refresh', async () => {
      const { app, catalog, runtimeLinksStore } = await setup();
      catalog.getEntitiesByRefs.mockResolvedValue({
        items: [api('a'), api('b')],
      });
      catalog.getEntityByRef.mockResolvedValue(bruno());
      const res = await request(app).post('/links').send(body);
      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        linked: true,
        collectionRef: 'bruno:default/pets',
        apiRefs: ['api:default/a', 'api:default/b'],
        refreshRequested: true,
      });
      expect(runtimeLinksStore.insert).toHaveBeenCalledWith([
        {
          collectionRef: 'bruno:default/pets',
          apiRef: 'api:default/a',
          createdBy: USER,
        },
        {
          collectionRef: 'bruno:default/pets',
          apiRef: 'api:default/b',
          createdBy: USER,
        },
      ]);
      expect(catalog.refreshEntity).toHaveBeenCalledWith(
        'bruno:default/pets',
        expect.anything(),
      );
    });

    it.each([new Error('down'), notAnError])(
      'still links when the refresh fails: %p',
      async failure => {
        const { app, catalog, logger } = await setup();
        catalog.getEntitiesByRefs.mockResolvedValue({
          items: [api('a'), api('b')],
        });
        catalog.getEntityByRef.mockResolvedValue(bruno());
        catalog.refreshEntity.mockRejectedValue(failure);
        const res = await request(app).post('/links').send(body);
        expect(res.status).toBe(201);
        expect(res.body.refreshRequested).toBe(false);
        expect(logger.warn).toHaveBeenCalledWith(
          expect.stringContaining(
            'Could not schedule an immediate refresh of bruno:default/pets',
          ),
          expect.objectContaining({ message: 'down' }),
        );
      },
    );
  });

  describe('DELETE /links', () => {
    it('is forbidden when runtime writes are disabled', async () => {
      const { app } = await setup({ allowRuntimeWrites: false });
      const res = await request(app).delete('/links?collection=pets&api=a');
      expect(res.status).toBe(403);
    });

    it('requires both refs', async () => {
      const { app } = await setup();
      const res = await request(app).delete('/links?collection=pets');
      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe(
        'An API entity reference is required.',
      );
    });

    it('is forbidden without the unlink permission on the collection', async () => {
      const { app, permissions, runtimeLinksStore } = await setup();
      deny(permissions);
      const res = await request(app).delete('/links?collection=pets&api=a');
      expect(res.status).toBe(403);
      expect(res.body.error.message).toBe(
        'You are not allowed to unlink APIs from bruno:default/pets.',
      );
      expect(permissions.authorize).toHaveBeenCalledWith(
        [
          {
            permission: expect.objectContaining({ name: 'bruno.link.delete' }),
            resourceRef: 'bruno:default/pets',
          },
        ],
        { credentials: expect.anything() },
      );
      expect(runtimeLinksStore.delete).not.toHaveBeenCalled();
    });

    it('reports a link that does not exist', async () => {
      const { app, runtimeLinksStore } = await setup();
      runtimeLinksStore.delete.mockResolvedValue(false);
      const res = await request(app).delete('/links?collection=pets&api=a');
      expect(res.status).toBe(404);
      expect(res.body.error.message).toContain(
        'api:default/a is not linked to bruno:default/pets',
      );
    });

    it('removes the link and requests a refresh', async () => {
      const { app, runtimeLinksStore } = await setup();
      const res = await request(app).delete('/links?collection=pets&api=a');
      expect(res.body).toEqual({
        unlinked: true,
        collectionRef: 'bruno:default/pets',
        apiRefs: ['api:default/a'],
        refreshRequested: true,
      });
      expect(runtimeLinksStore.delete).toHaveBeenCalledWith(
        'bruno:default/pets',
        'api:default/a',
      );
    });
  });

  describe('GET /entities/:namespace/:name/docs', () => {
    it('returns 404 for a missing collection', async () => {
      const { app } = await setup();
      const res = await request(app).get('/entities/default/pets/docs');
      expect(res.status).toBe(404);
      expect(res.text).toContain('No Bruno collection named default/pets.');
      expect(res.headers['content-security-policy']).toContain(
        "frame-ancestors 'self' http://localhost:3000",
      );
    });

    it('returns 400 for an entity that is not a Bruno collection', async () => {
      const { app, catalog } = await setup();
      catalog.getEntityByRef.mockResolvedValue(api('pets'));
      const res = await request(app).get('/entities/default/pets/docs');
      expect(res.status).toBe(400);
      expect(res.text).toContain('is a API entity, not a Bruno collection');
    });

    it.each([undefined, { definition: 5 }, { definition: '' }])(
      'returns 404 without a definition: %p',
      async spec => {
        const { app, catalog } = await setup();
        catalog.getEntityByRef.mockResolvedValue(bruno(spec));
        const res = await request(app).get('/entities/default/pets/docs');
        expect(res.status).toBe(404);
        expect(res.text).toContain('No API documentation has been generated');
      },
    );

    it('renders the docs with the entity title and theme', async () => {
      const { app, catalog } = await setup();
      catalog.getEntityByRef.mockResolvedValue(
        bruno({ definition: 'info: x' }, { title: 'Pets API' }),
      );
      const res = await request(app).get(
        '/entities/default/pets/docs?theme=dark',
      );
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/html');
      expect(res.text).toContain('<title>Pets API - API Documentation</title>');
      expect(res.text).toContain("theme: 'dark' });");
      expect(catalog.getEntityByRef).toHaveBeenCalledWith(
        { kind: 'Bruno', namespace: 'default', name: 'pets' },
        expect.anything(),
      );
    });

    it('falls back to the entity name and the light theme', async () => {
      const { app, catalog } = await setup();
      catalog.getEntityByRef.mockResolvedValue(bruno({ definition: 'x' }));
      const res = await request(app).get('/entities/default/pets/docs');
      expect(res.text).toContain('<title>pets - API Documentation</title>');
      expect(res.text).toContain("theme: 'light' });");
    });
  });
});
