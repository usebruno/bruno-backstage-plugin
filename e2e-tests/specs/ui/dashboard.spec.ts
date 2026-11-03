import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import { test, expect } from '../../support/fixtures';
import { DashboardPage } from '../../support/pages/DashboardPage';
import { entityPath } from '../../support/pages/BrunoEntityPage';

failOnBrowserErrors();

const CONFIG_TITLE = 'E2E Bru Collection (config)';
const OPENCOLLECTION_TITLE = 'E2E OpenCollection Demo';
const AUTHORED_TITLE = 'QA Authored Metadata (title from descriptor)';

test.describe('Bruno dashboard', () => {
  let dashboard: DashboardPage;

  test.beforeEach(async ({ page }) => {
    dashboard = new DashboardPage(page);
    await dashboard.openFromSidebar();
  });

  test('lists only Bruno entities', async ({ page }) => {
    await expect(
      dashboard.tableTitle(/All Bruno Collections \(\d+\)/),
    ).toBeVisible();
    await expect(dashboard.collectionLink(CONFIG_TITLE)).toBeVisible();
    await expect(dashboard.collectionLink(OPENCOLLECTION_TITLE)).toBeVisible();
    await expect(dashboard.collectionLink('GitHub REST API')).toHaveCount(0);
    await expect(page.getByText('Kind', { exact: true })).toHaveCount(0);
  });

  test('shows the collection columns', async ({ page }) => {
    for (const column of ['Name', 'Owner', 'Type', 'Version', 'Description']) {
      await expect(
        page.getByRole('columnheader', { name: column, exact: true }),
      ).toBeVisible();
    }
    const row = dashboard.row(CONFIG_TITLE);
    await expect(row).toContainText('guests');
    await expect(row).toContainText('collection');
    await expect(row).toContainText(
      'Bru collection for the Bruno Backstage E2E suite.',
    );
  });

  test('filters by the user list', async ({ page, uiCollection }) => {
    const title = `E2E ${await uiCollection.create()}`;
    await page.reload();

    await dashboard.userFilter('Owned').click();
    await expect(
      dashboard.tableTitle(/Owned Bruno Collections? \(\d+\)/),
    ).toBeVisible();
    await expect(dashboard.collectionLink(title)).toBeVisible();

    await dashboard.starButton(title).click();
    await dashboard.userFilter('Starred').click();
    await expect(
      dashboard.tableTitle(/Starred Bruno Collections? \(\d+\)/),
    ).toBeVisible();
    await expect(dashboard.collectionLink(title)).toBeVisible();

    await dashboard.userFilter('All').click();
    await expect(
      dashboard.tableTitle(/All Bruno Collections \(\d+\)/),
    ).toBeVisible();
  });

  test('filters by owner and tag', async ({ page }) => {
    await page.getByRole('combobox', { name: 'Owner' }).click();
    await page.getByRole('option', { name: /bruno-editors/ }).click();
    await page.keyboard.press('Escape');

    await expect(dashboard.collectionLink(OPENCOLLECTION_TITLE)).toBeVisible();
    await expect(dashboard.collectionLink(CONFIG_TITLE)).toHaveCount(0);

    await page.getByRole('combobox', { name: 'Tags' }).click();
    await page.getByRole('option', { name: /payments/ }).click();
    await page.keyboard.press('Escape');

    await expect(dashboard.collectionLink(AUTHORED_TITLE)).toBeVisible();
    await expect(dashboard.collectionLink(OPENCOLLECTION_TITLE)).toHaveCount(0);
  });

  test('opens the entity page of a collection', async ({ page }) => {
    await dashboard.collectionLink(CONFIG_TITLE).click();

    await expect(page).toHaveURL(entityPath('bruno', 'e2e-bru-collection'));
  });

  test('links to the add collection wizard', async ({ page }) => {
    await dashboard.addButton.click();

    await expect(page).toHaveURL(/\/bruno\/add$/);
    await expect(page.getByTestId('bruno-add-url-input')).toBeVisible();
  });
});
