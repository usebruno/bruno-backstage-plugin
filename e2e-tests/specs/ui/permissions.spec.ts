import type { Page } from '@playwright/test';
import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import { test, expect } from '../../support/fixtures';
import { collectionUrl } from '../../support/github';
import { AddCollectionWizard } from '../../support/pages/AddCollectionWizard';
import { BrunoEntityPage } from '../../support/pages/BrunoEntityPage';
import { EntityMenu } from '../../support/pages/EntityMenu';
import {
  openDeleteDialog,
  openEditDialog,
} from '../../support/pages/CollectionDialogs';
import { ACCESS, type User } from '../../support/users';

const BRU_URL = collectionUrl('bru-collection');

async function seedAndOpen(
  page: Page,
  uiCollection: { create(): Promise<string> },
) {
  const name = await uiCollection.create();
  const entity = new BrunoEntityPage(page, name);
  await entity.open();
  await entity.expectTitle(`E2E ${name}`);
  return name;
}

for (const user of ['alice', 'guest'] as User[]) {
  test.describe(`As ${user}`, () => {
    test.use({ user });
    failOnBrowserErrors();

    test('the wizard offers both registration flows', async ({ page }) => {
      const wizard = new AddCollectionWizard(page);
      await wizard.goToRegistration(BRU_URL, {
        name: `e2e-${user}-collection`,
        title: user,
      });

      await expect(wizard.addToCatalogFlow).toBeVisible();
      await expect(wizard.pullRequestFlow).toBeVisible();
    });

    test('can edit and delete a UI collection', async ({
      page,
      uiCollection,
      targetConfig,
    }) => {
      const name = await seedAndOpen(page, uiCollection);

      const edit = await openEditDialog(page, targetConfig);
      await edit.titleInput.fill(`Edited by ${user}`);
      await edit.saveButton.click();
      await expect(edit.root).toHaveCount(0);
      await expect(page.getByText(`Saved ${name}`)).toBeVisible();

      const remove = await openDeleteDialog(page, targetConfig);
      await remove.confirmButton.click();
      await expect(page.getByText(`Deleted ${name}`)).toBeVisible();
    });
  });
}

for (const user of ['bob', 'carol'] as User[]) {
  test.describe(`As ${user}`, () => {
    test.use({ user });

    test.describe(() => {
      failOnBrowserErrors();

      test('the wizard only offers the pull request flow', async ({ page }) => {
        const wizard = new AddCollectionWizard(page);
        await wizard.goToDescribe(BRU_URL);
        await wizard.describe({
          name: `e2e-${user}-collection`,
          title: user,
        });

        await expect(wizard.prTitleInput).toBeVisible();
        await expect(wizard.flowPicker).toBeHidden();
        await expect(wizard.createStep).toContainText('Review Pull Request');
        await expect(wizard.registerStep).toHaveCount(0);
      });
    });

    test('cannot delete a UI collection', async ({
      page,
      uiCollection,
      targetConfig,
    }) => {
      await seedAndOpen(page, uiCollection);

      const menu = new EntityMenu(page, targetConfig);
      await menu.open();
      await expect(menu.item('Inspect entity')).toBeVisible();
      await expect(menu.enabled(menu.editItem())).toHaveCount(
        Number(ACCESS[user].update),
      );
      await expect(menu.deleteItem()).toHaveCount(
        Number(targetConfig.showsDeniedMenuItems),
      );
      await expect(menu.enabled(menu.deleteItem())).toHaveCount(0);
    });
  });
}

test.describe('As an editor', () => {
  test.use({ user: 'bob' });
  failOnBrowserErrors();

  test('can edit a UI collection', async ({
    page,
    uiCollection,
    targetConfig,
  }) => {
    const name = await seedAndOpen(page, uiCollection);

    const dialog = await openEditDialog(page, targetConfig);
    await dialog.titleInput.fill('Edited by bob');
    await dialog.saveButton.click();

    await expect(dialog.root).toHaveCount(0);
    await expect(page.getByText(`Saved ${name}`)).toBeVisible();
  });
});

test.describe('As a viewer', () => {
  test.use({ user: 'carol' });

  test('cannot edit a UI collection', async ({
    page,
    uiCollection,
    targetConfig,
  }) => {
    await seedAndOpen(page, uiCollection);

    const menu = new EntityMenu(page, targetConfig);
    await menu.open();
    await expect(menu.item('Inspect entity')).toBeVisible();
    await expect(menu.editItem()).toHaveCount(
      Number(targetConfig.showsDeniedMenuItems),
    );
    await expect(menu.enabled(menu.editItem())).toHaveCount(0);
  });
});
