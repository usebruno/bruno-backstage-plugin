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

const USER = 'user:default/mock';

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
  };
}

function deny(permissions: ReturnType<typeof mockServices.permissions.mock>) {
  permissions.authorize.mockResolvedValue([{ result: AuthorizeResult.DENY }]);
}

const validBody = {
  name: 'pets',
  title: 'Pets',
  url: 'https://github.com/o/r/tree/main/pets/',
  owner: 'group:default/team',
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
        { ...validBody, owner: undefined },
        'An owner entity reference is required.',
      ],
      [{ ...validBody, owner: null }, 'An owner entity reference is required.'],
      [{ ...validBody, owner: '' }, 'An owner entity reference is required.'],
      [
        { ...validBody, partOf: 'api:a' },
        '`partOf` must be a list of API entity references.',
      ],
    ])('rejects invalid input %#', async (body, message) => {
      const { app, uiCollectionStore } = await setup();
      const res = await request(app).post('/collections').send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.message).toEqual(message);
      expect(uiCollectionStore.insert).not.toHaveBeenCalled();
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
        expect.objectContaining({ owner: 'group:default/team', partOf: [] }),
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

    it('deletes the collection and publishes the change', async () => {
      const { app, events } = await setup();
      const res = await request(app).delete('/collections/Pets');
      expect(res.body).toEqual({
        deleted: true,
        name: 'Pets',
      });
      expect(events.publish).toHaveBeenCalledWith({
        topic: 'bruno.collections',
        eventPayload: { name: 'Pets' },
      });
    });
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

    it.each([null, ''])('rejects an owner of %p', async owner => {
      const { app, uiCollectionStore } = await setupStored();
      const res = await request(app)
        .post('/collections/pets/update')
        .send({ owner });
      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe(
        'An owner entity reference is required.',
      );
      expect(uiCollectionStore.update).not.toHaveBeenCalled();
    });

    it('writes only the fields that were sent and changed', async () => {
      const { app, uiCollectionStore, events } = await setupStored();
      const res = await request(app)
        .post('/collections/pets/update')
        .send({ title: 'Pet Store', owner: 'group:default/team' });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        updated: true,
        name: 'Pets',
        entityRef: 'bruno:default/pets',
        title: 'Pet Store',
        owner: 'group:default/team',
        partOf: ['api:default/cats', 'api:default/dogs'],
      });
      expect(uiCollectionStore.update).toHaveBeenCalledWith('Pets', {
        title: 'Pet Store',
      });
      expect(events.publish).toHaveBeenCalledWith({
        topic: 'bruno.collections',
        eventPayload: { name: 'Pets' },
      });
    });

    it('skips the write when nothing changed', async () => {
      const { app, uiCollectionStore, events } = await setupStored();
      const res = await request(app)
        .post('/collections/pets/update')
        .send({
          title: 'Pets',
          partOf: ['api:default/dogs', 'api:default/cats'],
        });
      expect(res.status).toBe(200);
      expect(uiCollectionStore.update).not.toHaveBeenCalled();
      expect(events.publish).not.toHaveBeenCalled();
    });

    it('replaces partOf and checks only the newly added APIs', async () => {
      const { app, uiCollectionStore, catalog } = await setupStored();
      const res = await request(app)
        .post('/collections/pets/update')
        .send({ partOf: ['api:default/cats', 'frogs'] });
      expect(res.status).toBe(200);
      expect(res.body.partOf).toEqual([
        'api:default/cats',
        'api:default/frogs',
      ]);
      expect(uiCollectionStore.update).toHaveBeenCalledWith('Pets', {
        partOf: ['api:default/cats', 'api:default/frogs'],
      });
      expect(catalog.getEntitiesByRefs).toHaveBeenCalledWith(
        { entityRefs: ['api:default/frogs'] },
        { credentials: expect.anything() },
      );
    });

    it('rejects added APIs missing from the catalog', async () => {
      const { app, catalog, uiCollectionStore } = await setupStored();
      catalog.getEntitiesByRefs.mockResolvedValue({ items: [undefined] });
      const res = await request(app)
        .post('/collections/pets/update')
        .send({ partOf: ['api:default/ghost'] });
      expect(res.status).toBe(404);
      expect(uiCollectionStore.update).not.toHaveBeenCalled();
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
      expect(res.text).toContain("mode: 'dark' }");
      expect(res.text).toContain('const appOrigin = "http://localhost:3000";');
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
      expect(res.text).toContain("mode: 'light' }");
    });

    it('links the repository of a collection on a known host', async () => {
      const { app, catalog } = await setup();
      catalog.getEntityByRef.mockResolvedValue(
        bruno({
          definition: 'x',
          url: 'https://github.com/acme/pets/tree/main',
        }),
      );
      const res = await request(app).get('/entities/default/pets/docs');
      expect(res.status).toBe(200);
      expect(res.text).toContain(
        'repositoryUrl: "https://github.com/acme/pets",',
      );
    });

    it('renders the docs without a repository on an unknown host', async () => {
      const { app, catalog, logger } = await setup();
      catalog.getEntityByRef.mockResolvedValue(
        bruno({ definition: 'x', url: 'https://git.other.io/acme/pets' }),
      );
      const res = await request(app).get('/entities/default/pets/docs');
      expect(res.status).toBe(200);
      expect(res.text).not.toContain('repositoryUrl');
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'Bruno cannot read repositories on git.other.io.',
        ),
      );
    });
  });
});
