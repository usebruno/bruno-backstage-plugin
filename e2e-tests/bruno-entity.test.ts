import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import {
  test,
  expect,
  entityPath,
  captureWindowOpen,
  brunoDeepLink,
} from './fixtures';

failOnBrowserErrors();

test.describe('Bruno collection entity page', () => {
  test('shows the collection overview and its associated APIs', async ({
    page,
  }) => {
    await page.goto(entityPath('bruno', 'sarvam-ai-collection'));

    await expect(
      page.getByRole('heading', { name: 'Sarvam AI Collection' }).first(),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'sarvam-ai' })).toBeVisible();

    await expect(page.getByText('Associated APIs')).toBeVisible();
    await expect(
      page.getByRole('row').filter({ hasText: 'Sarvam AI API' }),
    ).toBeVisible();
  });

  test('hides edit and delete for collections defined in source control', async ({
    page,
  }) => {
    await page.goto(entityPath('bruno', 'sarvam-ai-collection'));

    await expect(page.getByText('Open Collection')).toBeVisible();
    await expect(page.getByText('Edit Entity')).toHaveCount(0);
    await expect(page.getByText('Delete Entity')).toHaveCount(0);
  });

  test('opens the collection in Bruno', async ({ page }) => {
    const openedUrls = await captureWindowOpen(page);
    await page.goto(entityPath('bruno', 'sarvam-ai-collection'));

    await page.getByText('Open Collection').click();

    await expect
      .poll(openedUrls)
      .toEqual([
        brunoDeepLink('https://github.com/bruno-collections/bruno-sarvamai'),
      ]);
  });

  test('renders the generated API docs', async ({ page }) => {
    await page.goto(entityPath('bruno', 'sarvam-ai-collection'));

    await page.getByRole('link', { name: 'API Docs' }).click();

    await expect(page).toHaveURL(/\/collection-docs$/);
    const docs = page.frameLocator('iframe[title="Collection Docs"]');
    await expect(docs.getByText('Requests').first()).toBeVisible();
  });
});
