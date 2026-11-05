import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import { test, expect } from '../../support/fixtures';
import {
  BrunoEntityPage,
  entityPath,
} from '../../support/pages/BrunoEntityPage';
import { CollectionView } from '../../support/pages/CollectionView';

const NAME = 'e2e-bru-collection';
const TITLE = 'E2E Bru Collection (config)';
const COLLECTION_PATH = `${entityPath('bruno', NAME)}/collection`;

test.describe('Collection tab', () => {
  test.describe(() => {
    failOnBrowserErrors();

    test('embeds the collection docs page', async ({ page, backend }) => {
      await new BrunoEntityPage(page, NAME).open('/collection');
      const view = new CollectionView(page);

      await view.expectDocsFor(NAME);
      const response = await page.request.get((await view.frameSrc()).href, {
        headers: await backend.headers(),
      });
      expect(response.status()).toBe(200);
    });

    test('shows the pending state', async ({ page }) => {
      await new BrunoEntityPage(page, 'qa-no-manifest').open('/collection');
      const view = new CollectionView(page);

      await expect(
        page.getByText('Collection not available yet'),
      ).toBeVisible();
      await expect(view.frameElement).toHaveCount(0);
      await expect(view.openFullScreenButton).toHaveCount(0);
    });

    test('shows the failed state', async ({ page }) => {
      await new BrunoEntityPage(page, 'qa-broken-manifest').open('/collection');

      await expect(
        page.getByText('Collection could not be generated'),
      ).toBeVisible();
      await expect(new CollectionView(page).frameElement).toHaveCount(0);
    });

    test('loads the docs in the dark theme', async ({ page }) => {
      await page.addInitScript(() =>
        window.localStorage.setItem('theme', 'dark'),
      );
      await new BrunoEntityPage(page, NAME).open('/collection');

      await new CollectionView(page).expectDocsFor(NAME, 'dark');
    });

    test('loads the docs in the new theme when the app theme changes', async ({
      page,
      context,
    }) => {
      await new BrunoEntityPage(page, NAME).open('/collection');
      const view = new CollectionView(page);
      await view.expectDocsFor(NAME);

      const otherTab = await context.newPage();
      await otherTab.goto('/settings');
      await otherTab.evaluate(() =>
        window.localStorage.setItem('theme', 'dark'),
      );
      await otherTab.close();

      await view.expectDocsFor(NAME, 'dark');
    });

    test('opens the collection in full screen', async ({ page }) => {
      await new BrunoEntityPage(page, NAME).open('/collection');
      const view = new CollectionView(page);

      await view.openFullScreenButton.click();

      await expect(page).toHaveURL(COLLECTION_PATH);
      await expect(view.dialog(TITLE)).toBeVisible();
      await expect(view.breadcrumbs).toHaveAttribute(
        'aria-label',
        'Collection location',
      );
      await expect(
        view.breadcrumbs.getByRole('link', { name: TITLE }),
      ).toBeVisible();
      await expect(view.frameElement).toBeVisible();
    });

    for (const { how, close } of [
      {
        how: 'the close button',
        close: (view: CollectionView) => view.closeFullScreenButton.click(),
      },
      {
        how: 'Escape',
        close: (view: CollectionView) => view.page.keyboard.press('Escape'),
      },
    ]) {
      test(`closes full screen with ${how}`, async ({ page }) => {
        await new BrunoEntityPage(page, NAME).open('/collection');
        const view = new CollectionView(page);
        await view.openFullScreenButton.click();
        await expect(view.dialog(TITLE)).toBeVisible();

        await close(view);

        await expect(view.dialog(TITLE)).toHaveCount(0);
        await expect(page).toHaveURL(COLLECTION_PATH);
      });
    }
  });

  test(
    'renders the collection from the Bruno CDN',
    { tag: ['@external'] },
    async ({ page }) => {
      await new BrunoEntityPage(page, NAME).open('/collection');

      await expect(
        page
          .getByTestId('bruno-collection-frame')
          .contentFrame()
          .getByText('List users')
          .first(),
      ).toBeAttached();
    },
  );
});
