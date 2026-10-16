import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import { test, expect, entityPath, uniqueCollectionName } from './fixtures';
import { pickOption } from './wizard';

failOnBrowserErrors();

test.describe('Manage a collection added from the UI', () => {
  let name: string;
  let title: string;

  test.beforeEach(async ({ page, brunoBackend }) => {
    name = uniqueCollectionName();
    title = `E2E ${name}`;
    await brunoBackend.createCollection({ name, title });
    await brunoBackend.waitForEntity(name);
    await page.goto(entityPath('bruno', name));
    await expect(
      page.getByRole('heading', { name: title }).first(),
    ).toBeVisible();
  });

  test.afterEach(async ({ brunoBackend }) => {
    await brunoBackend.deleteCollection(name);
  });

  test('edits the title and the associated APIs', async ({
    page,
    brunoBackend,
  }) => {
    const newTitle = `${title} edited`;

    await page.getByText('Edit Entity').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText(`Edit ${name}`)).toBeVisible();
    await expect(dialog.getByLabel('Entity name')).toBeDisabled();
    await expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled();

    await dialog.getByLabel('Display title').fill(newTitle);
    await pickOption(
      page,
      'Part of (APIs)',
      'SCIM',
      'SCIM 2.0 Provisioning API',
    );
    await dialog.getByRole('button', { name: 'Save' }).click();

    await expect(dialog).toHaveCount(0);
    await expect(page.getByText(`Saved ${name}`)).toBeVisible();

    await brunoBackend.waitForEntity(
      name,
      entity =>
        entity.metadata.title === newTitle &&
        (entity.spec.partOf ?? []).includes(
          'api:default/scim-provisioning-api',
        ),
    );
    await page.reload();
    await expect(
      page.getByRole('heading', { name: newTitle }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'scim-provisioning-api' }).first(),
    ).toBeVisible();
  });

  test('cancelling the edit keeps the collection unchanged', async ({
    page,
  }) => {
    await page.getByText('Edit Entity').click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Display title').fill('Discarded title');
    await dialog.getByRole('button', { name: 'Cancel' }).click();

    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByRole('heading', { name: title }).first(),
    ).toBeVisible();
  });

  test('deletes the collection from the catalog', async ({
    page,
    brunoBackend,
  }) => {
    await page.getByText('Delete Entity').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText(`Delete ${name}?`)).toBeVisible();

    await dialog.getByRole('button', { name: 'Delete' }).click();

    await expect(page).toHaveURL(/\/bruno(\?|$)/);
    await expect(page.getByText(`Deleted ${name}`)).toBeVisible();

    await brunoBackend.waitForEntityRemoval(name);
    await page.reload();
    await expect(page.getByText(/All Bruno Collections \(\d+\)/)).toBeVisible();
    await expect(
      page.getByRole('link', { name: title, exact: true }),
    ).toHaveCount(0);
  });
});
