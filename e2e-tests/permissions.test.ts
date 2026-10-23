import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import {
  test,
  expect,
  entityPath,
  uniqueCollectionName,
  SAMPLE_USERS,
  SCIM_COLLECTION_URL,
  type SampleUser,
} from './fixtures';
import { analyzeUrl, fillMeta, next, openWizard } from './wizard';
import { confirmDelete, saveTitle } from './collectionDialogs';
import type { APIResponse } from '@playwright/test';

const LINKED_API = 'api:default/github-rest-api';

const MATRIX: {
  user: SampleUser;
  create: boolean;
  update: boolean;
  remove: boolean;
  link: boolean;
}[] = [
  {
    user: SAMPLE_USERS.admin,
    create: true,
    update: true,
    remove: true,
    link: true,
  },
  {
    user: SAMPLE_USERS.editor,
    create: false,
    update: true,
    remove: false,
    link: true,
  },
  {
    user: SAMPLE_USERS.viewer,
    create: false,
    update: false,
    remove: false,
    link: false,
  },
];

async function expectAllowed(
  response: APIResponse,
  allowed: boolean,
  deniedMessage: string,
) {
  if (allowed) {
    expect(response.status(), await response.text()).toBeLessThan(300);
  } else {
    expect(response.status()).toBe(403);
    expect((await response.json()).error.message).toBe(
      `You are not allowed to ${deniedMessage}.`,
    );
  }
}

test.describe('Bruno permissions', () => {
  let name: string;
  let created: string;

  test.beforeEach(async ({ brunoBackend }) => {
    name = uniqueCollectionName();
    created = uniqueCollectionName();
    await brunoBackend.createCollection({ name, title: `E2E ${name}` });
    await brunoBackend.waitForEntity(name);
  });

  test.afterEach(async ({ brunoBackend }) => {
    await brunoBackend.unlink(`bruno:default/${name}`, LINKED_API);
    await brunoBackend.deleteCollection(created);
    await brunoBackend.deleteCollection(name);
  });

  for (const { user, create, update, remove, link } of MATRIX) {
    test(`${user} gets the expected access to the Bruno API`, async ({
      brunoBackend,
    }) => {
      const asUser = brunoBackend.as(user);
      const collectionRef = `bruno:default/${name}`;

      await expectAllowed(
        await asUser.call('POST', '/collections', {
          name: created,
          title: `E2E ${created}`,
          url: SCIM_COLLECTION_URL,
          owner: 'group:default/guests',
          partOf: [],
        }),
        create,
        'add Bruno collections',
      );
      await expectAllowed(
        await asUser.call('POST', `/collections/${name}/update`, {
          title: `E2E ${name} by ${user}`,
        }),
        update,
        `update the collection "${name}"`,
      );
      await expectAllowed(
        await asUser.link(collectionRef, [LINKED_API]),
        link,
        `link APIs to ${collectionRef}`,
      );
      await expectAllowed(
        await asUser.unlink(collectionRef, LINKED_API),
        link,
        `unlink APIs from ${collectionRef}`,
      );
      await expectAllowed(
        await asUser.call('DELETE', `/collections/${encodeURIComponent(name)}`),
        remove,
        `delete the collection "${name}"`,
      );
    });
  }

  test.describe('as a viewer', () => {
    test.use({ user: SAMPLE_USERS.viewer });

    test.describe(() => {
      failOnBrowserErrors();

      test('the wizard only offers the pull request flow', async ({
        page,
        brunoBackend,
      }) => {
        await brunoBackend.expectRuntimeWrites(true);
        await openWizard(page);
        await analyzeUrl(page, SCIM_COLLECTION_URL);
        await expect(page.getByText(/^Found bruno\.json/)).toBeVisible();
        await next(page);
        await fillMeta(page, {
          name: 'e2e-viewer-collection',
          title: 'Viewer',
        });
        await next(page);

        await expect(
          page.getByRole('radiogroup', {
            name: 'How to register the collection',
          }),
        ).toHaveCount(0);
        await expect(page.getByLabel('Pull request title')).toBeVisible();
      });
    });

    test('editing a UI collection is refused', async ({ page }) => {
      await page.goto(entityPath('bruno', name));
      await saveTitle(page, 'Not allowed');

      await expect(
        page.getByText(
          `You are not allowed to update the collection "${name}".`,
        ),
      ).toBeVisible();
    });

    test('deleting a UI collection is refused', async ({ page }) => {
      await page.goto(entityPath('bruno', name));
      await confirmDelete(page);

      await expect(
        page.getByText(
          `You are not allowed to delete the collection "${name}".`,
        ),
      ).toBeVisible();
    });
  });

  test.describe('as an admin', () => {
    test.use({ user: SAMPLE_USERS.admin });
    failOnBrowserErrors();

    test('the wizard offers both registration flows', async ({ page }) => {
      await openWizard(page);
      await analyzeUrl(page, SCIM_COLLECTION_URL);
      await expect(page.getByText(/^Found bruno\.json/)).toBeVisible();
      await next(page);
      await fillMeta(page, { name: 'e2e-admin-collection', title: 'Admin' });
      await next(page);

      await expect(
        page.getByRole('radio', { name: /Add Entity directly to catalog/ }),
      ).toBeVisible();
    });
  });
});
