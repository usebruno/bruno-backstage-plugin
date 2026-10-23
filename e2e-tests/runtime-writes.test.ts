import type { APIResponse } from '@playwright/test';
import {
  test,
  expect,
  entityPath,
  uniqueCollectionName,
  writeRuntimeWritesConfig,
  SCIM_COLLECTION_URL,
  type BrunoBackend,
} from './fixtures';
import { confirmDelete, saveTitle } from './collectionDialogs';

async function setRuntimeWrites(brunoBackend: BrunoBackend, allowed: boolean) {
  writeRuntimeWritesConfig(allowed);
  await brunoBackend.expectRuntimeWrites(allowed);
}

async function expectDisabled(response: APIResponse, what: string) {
  expect(response.status()).toBe(403);
  expect(await response.text()).toContain(
    `${what} in this Backstage instance is disabled.`,
  );
}

test.describe('Runtime writes switched off', () => {
  let name: string;

  test.beforeEach(async ({ brunoBackend }) => {
    name = uniqueCollectionName();
    await brunoBackend.createCollection({ name, title: `E2E ${name}` });
    await brunoBackend.waitForEntity(name);
    await setRuntimeWrites(brunoBackend, false);
  });

  test.afterEach(async ({ brunoBackend }) => {
    try {
      await setRuntimeWrites(brunoBackend, true);
    } finally {
      writeRuntimeWritesConfig(true);
      await brunoBackend.expectRuntimeWrites(true);
      await brunoBackend.deleteCollection(name);
    }
  });

  test('refuses every write to the Bruno API', async ({ brunoBackend }) => {
    const collectionRef = `bruno:default/${name}`;

    await expectDisabled(
      await brunoBackend.call('POST', '/collections', {
        name: uniqueCollectionName(),
        title: 'Not created',
        url: SCIM_COLLECTION_URL,
        owner: 'group:default/guests',
        partOf: [],
      }),
      'Adding a collection',
    );
    await expectDisabled(
      await brunoBackend.call('POST', `/collections/${name}/update`, {
        title: 'Not edited',
      }),
      'Editing a collection',
    );
    await expectDisabled(
      await brunoBackend.call('DELETE', `/collections/${name}`),
      'Deleting a collection',
    );
    await expectDisabled(
      await brunoBackend.link(collectionRef, ['api:default/github-rest-api']),
      'Linking an API to a collection',
    );
    await expectDisabled(
      await brunoBackend.unlink(collectionRef, 'api:default/github-rest-api'),
      'Deleting a link of an API to collection',
    );
  });

  test('editing a UI collection shows that writes are disabled', async ({
    page,
  }) => {
    await page.goto(entityPath('bruno', name));
    await saveTitle(page, 'Not edited');

    await expect(
      page.getByText(
        /Editing a collection in this Backstage instance is disabled/,
      ),
    ).toBeVisible();
  });

  test('deleting a UI collection shows that writes are disabled', async ({
    page,
    brunoBackend,
  }) => {
    await page.goto(entityPath('bruno', name));
    await confirmDelete(page);

    await expect(
      page.getByText(
        /Deleting a collection in this Backstage instance is disabled/,
      ),
    ).toBeVisible();
    expect(await brunoBackend.entity(name)).toBeDefined();
  });
});
