import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import { test, expect } from '../../support/fixtures';
import {
  BrunoEntityPage,
  entityPath,
} from '../../support/pages/BrunoEntityPage';
import {
  CollectionView,
  FULL_SCREEN_PARAM,
} from '../../support/pages/CollectionView';

const NAME = 'e2e-bru-collection';
const TITLE = 'E2E Bru Collection (config)';
const REF = `bruno:default/${NAME}`;
const COLLECTION_PATH = `${entityPath('bruno', NAME)}/collection`;

function fullScreenParam(url: string) {
  return new URL(url).searchParams.get(FULL_SCREEN_PARAM);
}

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

    test('sends theme changes to the frame without reloading it', async ({
      page,
    }) => {
      await new BrunoEntityPage(page, NAME).open('/collection');
      const view = new CollectionView(page);
      await view.expectDocsFor(NAME);
      await expect.poll(() => view.themeUpdates()).toEqual(['light']);

      await page.evaluate(() => {
        window.localStorage.setItem('theme', 'dark');
        window.dispatchEvent(new StorageEvent('storage', { key: 'theme' }));
      });

      await expect.poll(() => view.themeUpdates()).toEqual(['light', 'dark']);
      await view.expectDocsFor(NAME, 'light');
    });

    test('opens the collection in full screen', async ({ page }) => {
      await new BrunoEntityPage(page, NAME).open('/collection');
      const view = new CollectionView(page);

      await view.openFullScreenButton.click();

      await expect.poll(() => fullScreenParam(page.url())).toBe(REF);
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
      {
        how: 'the browser back button',
        close: async (view: CollectionView) => {
          await view.page.goBack();
        },
      },
    ]) {
      test(`closes full screen with ${how}`, async ({ page }) => {
        await new BrunoEntityPage(page, NAME).open('/collection');
        const view = new CollectionView(page);
        await view.openFullScreenButton.click();
        await expect(view.dialog(TITLE)).toBeVisible();

        await close(view);

        await expect(view.dialog(TITLE)).toHaveCount(0);
        await expect.poll(() => fullScreenParam(page.url())).toBeNull();
        await expect(page).toHaveURL(COLLECTION_PATH);
      });
    }

    test('opens a deep link in full screen and replaces it on close', async ({
      page,
    }) => {
      const startUrl = page.url();
      await page.goto(
        `${COLLECTION_PATH}?${FULL_SCREEN_PARAM}=${encodeURIComponent(REF)}`,
      );
      const view = new CollectionView(page);
      await expect(view.dialog(TITLE)).toBeVisible();

      await view.closeFullScreenButton.click();

      await expect(view.dialog(TITLE)).toHaveCount(0);
      await expect(page).toHaveURL(COLLECTION_PATH);

      await page.goBack();
      await expect(page).toHaveURL(startUrl);
    });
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
      ).toBeVisible();
    },
  );
});
