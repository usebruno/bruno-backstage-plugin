import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import {
  test,
  expect,
  entityPath,
  captureWindowOpen,
  brunoDeepLink,
} from './fixtures';

failOnBrowserErrors();

test.describe('API entity page', () => {
  test('lists the Bruno collections that document the API', async ({
    page,
  }) => {
    await page.goto(entityPath('api', 'sarvam-ai'));

    await expect(page.getByText('Bruno Collections')).toBeVisible();
    await expect(
      page.getByRole('row').filter({ hasText: 'Sarvam AI Collection' }),
    ).toBeVisible();
  });

  test('opens a collection in Bruno from the card', async ({ page }) => {
    const openedUrls = await captureWindowOpen(page);
    await page.goto(entityPath('api', 'sarvam-ai'));

    await page
      .getByRole('button', { name: 'Open sarvam-ai-collection in Bruno' })
      .click();

    await expect
      .poll(openedUrls)
      .toEqual([
        brunoDeepLink('https://github.com/bruno-collections/bruno-sarvamai'),
      ]);
  });

  test('navigates to the collection API docs from the card', async ({
    page,
  }) => {
    await page.goto(entityPath('api', 'sarvam-ai'));

    await page
      .getByRole('button', {
        name: 'View Bruno API Docs for sarvam-ai-collection',
      })
      .click();

    await expect(page).toHaveURL(
      `${entityPath('bruno', 'sarvam-ai-collection')}/collection-docs`,
    );
  });

  test('shows the empty state for an API without collections', async ({
    page,
  }) => {
    await page.goto(entityPath('api', 'aws-secret-manager'));

    await expect(
      page.getByText('No Bruno collection documents this API yet.'),
    ).toBeVisible();
  });
});
