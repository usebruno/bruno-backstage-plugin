import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import { test, expect } from './fixtures';

failOnBrowserErrors();

test('App should render the sidebar after guest sign-in', async ({ page }) => {
  const nav = page.getByRole('navigation', { name: 'sidebar nav' });
  await expect(
    nav.getByRole('link', { name: 'Catalog', exact: true }),
  ).toBeVisible();
  await expect(
    nav.getByRole('link', { name: 'APIs', exact: true }),
  ).toBeVisible();
  await expect(
    nav.getByRole('link', { name: 'Bruno', exact: true }),
  ).toBeVisible();
});
