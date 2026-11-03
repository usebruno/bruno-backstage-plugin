import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import { test, expect } from '../../support/fixtures';
import { BrunoEntityPage } from '../../support/pages/BrunoEntityPage';
import {
  openDeleteDialog,
  openEditDialog,
} from '../../support/pages/CollectionDialogs';
import { EntityMenu } from '../../support/pages/EntityMenu';

failOnBrowserErrors();

test.describe('Manage a collection added from the UI', () => {
  let name: string;
  let title: string;
  let entity: BrunoEntityPage;

  test.beforeEach(async ({ page, uiCollection }) => {
    name = await uiCollection.create();
    title = `E2E ${name}`;
    entity = new BrunoEntityPage(page, name);
    await entity.open();
    await entity.expectTitle(title);
  });

  test('shows edit and delete only for UI collections', async ({
    page,
    targetConfig,
  }) => {
    const menu = new EntityMenu(page, targetConfig);
    await menu.open();
    await expect(menu.editItem()).toBeVisible();
    await expect(menu.deleteItem()).toBeVisible();
    await page.keyboard.press('Escape');

    await new BrunoEntityPage(page, 'e2e-bru-collection').open();
    await menu.open();
    await expect(menu.item('Inspect entity')).toBeVisible();
    await expect(menu.editItem()).toHaveCount(0);
    await expect(menu.deleteItem()).toHaveCount(0);
  });

  test(
    'disables unregistering a UI collection',
    { tag: ['@legacy-only'] },
    async ({ page, targetConfig }) => {
      const menu = new EntityMenu(page, targetConfig);
      await menu.open();

      await expect(menu.unregisterItem()).toBeDisabled();
    },
  );

  test('opens the edit dialog with the current values', async ({
    page,
    targetConfig,
  }) => {
    const dialog = await openEditDialog(page, targetConfig);

    await expect(dialog.root).toContainText(`Edit ${name}`);
    await expect(dialog.nameInput).toBeDisabled();
    await expect(dialog.nameInput).toHaveValue(name);
    await expect(dialog.root).toContainText(
      'The entity name cannot be changed.',
    );
    await expect(dialog.titleInput).toHaveValue(title);
    await expect(dialog.ownerInput).toHaveValue('guests');
    await expect(dialog.saveButton).toBeDisabled();

    await dialog.titleInput.fill(`${title} edited`);
    await expect(dialog.saveButton).toBeEnabled();

    await dialog.titleInput.fill(' ');
    await expect(dialog.saveButton).toBeDisabled();
  });

  test('saves the title, owner and APIs', async ({
    page,
    backend,
    targetConfig,
  }) => {
    const newTitle = `${title} edited`;
    const dialog = await openEditDialog(page, targetConfig);
    await dialog.titleInput.fill(newTitle);
    await dialog.pick(dialog.ownerInput, 'bruno-editors', 'bruno-editors');
    await dialog.pick(dialog.partOfInput, 'GitHub', 'GitHub REST API');
    await page.keyboard.press('Escape');
    await dialog.saveButton.click();

    await expect(dialog.root).toHaveCount(0);
    await expect(page.getByText(`Saved ${name}`)).toBeVisible();
    await expect(
      page.getByText(
        'The catalog shows the changes once it has reprocessed the collection.',
      ),
    ).toHaveCount(Number(targetConfig.toastShowsDescription));

    await backend.waitForEntity(
      name,
      e =>
        e.metadata.title === newTitle &&
        e.spec.owner === 'group:default/bruno-editors' &&
        (e.spec.partOf ?? []).includes('api:default/github-rest-api'),
    );
    await page.reload();
    await entity.expectTitle(newTitle);
  });

  test('cancelling the edit keeps the collection unchanged', async ({
    page,
    backend,
    targetConfig,
  }) => {
    const dialog = await openEditDialog(page, targetConfig);
    await dialog.titleInput.fill('Discarded title');
    await dialog.cancelButton.click();

    await expect(dialog.root).toHaveCount(0);
    await entity.expectTitle(title);
    expect((await backend.entity(name))?.metadata.title).toBe(title);
  });

  test('deletes the collection and returns to the catalog', async ({
    page,
    backend,
    targetConfig,
  }) => {
    let dialog = await openDeleteDialog(page, targetConfig);
    await expect(dialog.root).toContainText(`Delete ${name}?`);
    await expect(dialog.root).toContainText(
      'The collection and its links to APIs are removed from this Backstage instance.',
    );
    await dialog.cancelButton.click();
    await expect(dialog.root).toHaveCount(0);
    await entity.expectTitle(title);

    dialog = await openDeleteDialog(page, targetConfig);
    await dialog.confirmButton.click();

    await expect(page.getByText(`Deleted ${name}`)).toBeVisible();
    await expect
      .poll(() => new URL(page.url()).pathname)
      .toBe(targetConfig.catalogIndexPath);
    await backend.waitForEntityRemoval(name);
  });
});
