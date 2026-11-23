import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import { test, expect } from '../../support/fixtures';
import { DashboardPage } from '../../support/pages/DashboardPage';
import { BrunoEntityPage } from '../../support/pages/BrunoEntityPage';

failOnBrowserErrors();

test.describe('Navigation', () => {
  test('the sidebar Bruno entry opens the dashboard', async ({ page }) => {
    const nav = page.getByRole('navigation', { name: 'sidebar nav' });
    await expect(nav.locator('a[href$="/bruno/add"]')).toHaveCount(0);

    await new DashboardPage(page).openFromSidebar();
  });

  test(
    'the legacy sidebar links to the API explorer',
    { tag: ['@legacy-only'] },
    async ({ page }) => {
      await expect(
        page
          .getByRole('navigation', { name: 'sidebar nav' })
          .getByRole('link', { name: 'APIs', exact: true }),
      ).toBeVisible();
    },
  );

  test(
    'a Bruno entity has no TechDocs tab or link',
    { tag: ['@new-only'] },
    async ({ page }) => {
      const entity = new BrunoEntityPage(page, 'e2e-bru-collection');
      await entity.open();

      await expect(entity.tab('Overview')).toBeVisible();
      await expect(entity.openInBrunoButton).toBeVisible();
      await expect(entity.tab('Docs')).toHaveCount(0);
      await expect(page.getByTitle('View TechDocs')).toHaveCount(0);
      await expect(page.getByText('View TechDocs')).toHaveCount(0);
    },
  );
});
