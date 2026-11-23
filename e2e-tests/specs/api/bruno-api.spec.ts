import { test, expect } from '../../support/fixtures';
import { DEFAULT_COLLECTION_URL } from '../../support/backend';
import { collectionUrl } from '../../support/github';

test.describe('Bruno HTTP API', () => {
  test('reports health without credentials', async ({ backend }) => {
    const response = await backend.call('GET', '/health', undefined, false);

    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  test.describe('probe', () => {
    test('finds a manifest', async ({ backend }) => {
      const response = await backend.call('POST', '/collections/probe', {
        url: DEFAULT_COLLECTION_URL,
      });

      expect(response.status()).toBe(200);
      expect(await response.json()).toMatchObject({
        found: true,
        manifest: {
          format: 'bru',
          manifestPath: 'bruno.json',
          title: 'E2E Bru Collection',
        },
      });
    });

    test('reports a folder without a manifest', async ({ backend }) => {
      const response = await backend.call('POST', '/collections/probe', {
        url: collectionUrl('no-manifest'),
      });

      expect(response.status()).toBe(200);
      expect(await response.json()).toEqual({
        found: false,
        reason: 'no-manifest',
      });
    });

    test('reports an unreadable URL', async ({ backend }) => {
      const response = await backend.call('POST', '/collections/probe', {
        url: collectionUrl('does-not-exist'),
      });

      expect(response.status()).toBe(400);
      expect(await response.json()).toMatchObject({
        found: false,
        reason: 'unreadable',
      });
    });

    test('rejects anonymous callers', async ({ backend }) => {
      const response = await backend.call(
        'POST',
        '/collections/probe',
        { url: DEFAULT_COLLECTION_URL },
        false,
      );

      expect(response.status()).toBe(401);
    });
  });

  test.describe('create', () => {
    const valid = (name: string) => ({
      name,
      title: `E2E ${name}`,
      url: DEFAULT_COLLECTION_URL,
      owner: 'group:default/guests',
      partOf: [],
    });

    test('validates the request', async ({ backend, uiCollection }) => {
      const name = uiCollection.register(uiCollection.uniqueName());
      const cases: { body: object; status: number; message: RegExp }[] = [
        {
          body: { ...valid(name), url: undefined },
          status: 400,
          message: /A collection url is required/,
        },
        {
          body: { ...valid(name), name: undefined },
          status: 400,
          message: /An entity name is required/,
        },
        {
          body: { ...valid(name), title: '' },
          status: 400,
          message: /An entity title is required/,
        },
        {
          body: { ...valid(name), name: 'not a valid name!' },
          status: 400,
          message: /is not a valid entity name/,
        },
        {
          body: { ...valid(name), title: 'a'.repeat(256) },
          status: 400,
          message: /A title is at most 255 characters/,
        },
        {
          body: { ...valid(name), owner: undefined },
          status: 400,
          message: /An owner entity reference is required/,
        },
        {
          body: { ...valid(name), url: collectionUrl('does-not-exist') },
          status: 400,
          message: /Backstage could not read this URL/,
        },
        {
          body: { ...valid(name), url: collectionUrl('no-manifest') },
          status: 400,
          message: /No bruno\.json or opencollection\.yml found/,
        },
        {
          body: { ...valid(name), partOf: ['api:default/does-not-exist'] },
          status: 404,
          message: /does not exist in the catalog/,
        },
      ];
      for (const { body, status, message } of cases) {
        const response = await backend.call('POST', '/collections', body);
        expect(response.status(), JSON.stringify(body)).toBe(status);
        expect((await response.json()).error.message).toMatch(message);
      }
    });

    test('creates a collection and refuses a duplicate', async ({
      backend,
      uiCollection,
    }) => {
      const name = uiCollection.register(uiCollection.uniqueName());

      const created = await backend.call('POST', '/collections', valid(name));
      expect(created.status()).toBe(201);
      const body = await created.json();
      expect(body).toMatchObject({
        name,
        title: `E2E ${name}`,
        namespace: 'default',
        entityRef: `bruno:default/${name}`,
      });
      expect(body.url).toContain('e2e-tests/collections/bru-collection');

      const duplicate = await backend.call('POST', '/collections', valid(name));
      expect(duplicate.status()).toBe(409);
    });
  });

  test('updates only UI collections', async ({ backend, uiCollection }) => {
    const name = await uiCollection.create({
      partOf: ['api:default/github-rest-api'],
    });

    const notUi = await backend.call(
      'POST',
      '/collections/e2e-bru-collection/update',
      { title: 'Nope' },
    );
    expect(notUi.status()).toBe(404);

    const partial = await backend.call('POST', `/collections/${name}/update`, {
      title: 'Partially updated',
    });
    expect(partial.status()).toBe(200);
    expect(await partial.json()).toMatchObject({
      updated: true,
      name,
      title: 'Partially updated',
      partOf: ['api:default/github-rest-api'],
    });

    const unknownApi = await backend.call(
      'POST',
      `/collections/${name}/update`,
      { partOf: ['api:default/does-not-exist'] },
    );
    expect(unknownApi.status()).toBe(404);
  });

  test('deletes only UI collections', async ({ backend }) => {
    const response = await backend.call(
      'DELETE',
      '/collections/e2e-bru-collection',
    );

    expect(response.status()).toBe(404);
  });

  test('lists the UI collections', async ({ backend, uiCollection }) => {
    const name = await uiCollection.create();

    const response = await backend.call('GET', '/collections');

    expect(response.status()).toBe(200);
    const { collections } = await response.json();
    expect(collections.map((c: { name: string }) => c.name)).toContain(name);
  });
});
