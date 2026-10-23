import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import { test, expect, SEEDED_COLLECTIONS, entityPath } from './fixtures';

failOnBrowserErrors();

test.describe('Bruno dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await page
      .getByRole('navigation', { name: 'sidebar nav' })
      .getByRole('link', { name: 'Bruno', exact: true })
      .click();
    await expect(page).toHaveURL(/\/bruno(\?|$)/);
  });

  test('lists the collections registered from the catalog', async ({
    page,
  }) => {
    await expect(
      page.getByRole('heading', { name: 'My Company Collection Explorer' }),
    ).toBeVisible();
    await expect(page.getByText(/All Bruno Collections \(\d+\)/)).toBeVisible();

    for (const { name, title } of SEEDED_COLLECTIONS) {
      await expect(
        page.locator(`a[href="${entityPath('bruno', name)}"]`),
      ).toHaveText(title);
    }
  });

  test('opens the entity page of a collection', async ({ page }) => {
    await page
      .getByRole('link', { name: 'Sarvam AI Collection', exact: true })
      .click();

    await expect(page).toHaveURL(entityPath('bruno', 'sarvam-ai-collection'));
    await expect(
      page.getByRole('heading', { name: 'Sarvam AI Collection' }).first(),
    ).toBeVisible();
  });

  test('links to the add collection wizard', async ({ page }) => {
    await page.getByRole('button', { name: 'Add Bruno Collection' }).click();

    await expect(page).toHaveURL(/\/bruno\/add$/);
    await expect(page.getByText('Enter the collection URL')).toBeVisible();
  });
});
