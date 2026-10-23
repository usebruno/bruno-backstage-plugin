import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import { test, expect, entityPath, uniqueCollectionName } from './fixtures';

const API_REF = 'api:default/github-rest-api';

function hasPartOf(entity: any, apiRef: string) {
  return (entity.relations ?? []).some(
    (r: { type: string; targetRef: string }) =>
      r.type === 'partOf' && r.targetRef === apiRef,
  );
}

test.describe('Runtime links API', () => {
  let name: string;
  let collectionRef: string;

  test.beforeEach(async ({ brunoBackend }) => {
    name = uniqueCollectionName();
    collectionRef = `bruno:default/${name}`;
    await brunoBackend.createCollection({ name, title: `E2E ${name}` });
    await brunoBackend.waitForEntity(name);
  });

  test.afterEach(async ({ brunoBackend }) => {
    await brunoBackend.unlink(collectionRef, API_REF);
    await brunoBackend.deleteCollection(name);
  });

  test.describe(() => {
    failOnBrowserErrors();

    test('links an API and shows it on the collection page', async ({
      page,
      brunoBackend,
    }) => {
      const response = await brunoBackend.link(collectionRef, [API_REF]);
      expect(response.status(), await response.text()).toBe(201);

      await brunoBackend.waitForEntity(name, e => hasPartOf(e, API_REF));
      await page.goto(entityPath('bruno', name));
      await expect(
        page.getByRole('row').filter({ hasText: 'GitHub REST API' }),
      ).toBeVisible();
    });

    test('unlinks an API and removes the relation', async ({
      brunoBackend,
    }) => {
      expect((await brunoBackend.link(collectionRef, [API_REF])).status()).toBe(
        201,
      );
      await brunoBackend.waitForEntity(name, e => hasPartOf(e, API_REF));

      const response = await brunoBackend.unlink(collectionRef, API_REF);
      expect(response.status(), await response.text()).toBe(200);

      await brunoBackend.waitForEntity(name, e => !hasPartOf(e, API_REF));
      const again = await brunoBackend.unlink(collectionRef, API_REF);
      expect(again.status()).toBe(404);
      expect(await again.text()).toContain(`is not linked to ${collectionRef}`);
    });
  });

  test('refuses an API that is already linked', async ({ brunoBackend }) => {
    expect((await brunoBackend.link(collectionRef, [API_REF])).status()).toBe(
      201,
    );

    const response = await brunoBackend.link(collectionRef, [API_REF]);
    expect(response.status()).toBe(409);
    expect(await response.text()).toContain('already linked');
  });

  test('refuses an API already declared in spec.partOf', async ({
    brunoBackend,
  }) => {
    await brunoBackend.waitForEntity('qa-github-rest-api');

    const response = await brunoBackend.link(
      'bruno:default/qa-github-rest-api',
      [API_REF],
    );
    expect(response.status()).toBe(409);
    expect(await response.text()).toContain('spec.partOf');
  });

  test('refuses an API that does not exist', async ({ brunoBackend }) => {
    const response = await brunoBackend.link(collectionRef, [
      'api:default/does-not-exist',
    ]);
    expect(response.status()).toBe(404);
    expect(await response.text()).toContain(
      'does not exist in the catalog, so linking would produce a relation',
    );
  });

  test('refuses a collection ref that is not a Bruno entity', async ({
    brunoBackend,
  }) => {
    const response = await brunoBackend.link('api:default/sarvam-ai', [
      API_REF,
    ]);
    expect(response.status()).toBe(400);
  });

  test('drops the links when the UI collection is deleted', async ({
    brunoBackend,
  }) => {
    expect((await brunoBackend.link(collectionRef, [API_REF])).status()).toBe(
      201,
    );
    await brunoBackend.waitForEntity(name, e => hasPartOf(e, API_REF));

    await brunoBackend.deleteCollection(name);
    await brunoBackend.waitForEntityRemoval(name);
    await brunoBackend.createCollection({ name, title: `E2E ${name}` });

    await brunoBackend.waitForEntity(name, e =>
      (e.relations ?? []).some((r: { type: string }) => r.type === 'ownedBy'),
    );
    expect(hasPartOf(await brunoBackend.entity(name), API_REF)).toBe(false);
    expect((await brunoBackend.unlink(collectionRef, API_REF)).status()).toBe(
      404,
    );
  });
});
