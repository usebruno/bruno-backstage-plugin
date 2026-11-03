import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import { test, expect } from '../../support/fixtures';
import { FIXTURE_REPO, brunoDeepLink } from '../../support/github';
import { ApiEntityPage } from '../../support/pages/ApiEntityPage';
import { entityPath } from '../../support/pages/BrunoEntityPage';
import {
  CollectionView,
  FULL_SCREEN_PARAM,
} from '../../support/pages/CollectionView';

failOnBrowserErrors();

const CONFIG_NAME = 'e2e-bru-collection';
const CONFIG_TITLE = 'E2E Bru Collection (config)';
const OPENCOLLECTION_NAME = 'e2e-opencollection';
const OPENCOLLECTION_TITLE = 'E2E OpenCollection Demo';

test.describe('API entity page', () => {
  test('lists the Bruno collections that document the API', async ({
    page,
  }) => {
    const api = new ApiEntityPage(page, 'github-rest-api');
    await api.open();

    await expect(page.getByText('Bruno Collections')).toBeVisible();
    for (const column of [
      'Name',
      'Owner',
      'Version',
      'Description',
      'Actions',
    ]) {
      await expect(
        page.getByRole('columnheader', { name: column, exact: true }).first(),
      ).toBeVisible();
    }
    for (const name of [
      CONFIG_NAME,
      OPENCOLLECTION_NAME,
      'qa-github-rest-api',
    ]) {
      await expect(api.viewCollectionButton(name)).toBeVisible();
    }
  });

  test('shows the card empty state for an API without collections', async ({
    page,
  }) => {
    await new ApiEntityPage(page, 'e2e-api-without-collections').open();

    await expect(
      page.getByText('No Bruno collection documents this API yet.'),
    ).toBeVisible();
  });

  test('opens a collection in Bruno from the card', async ({
    page,
    context,
  }) => {
    await context.route('https://fetch.usebruno.com/**', route =>
      route.fulfill({ body: '' }),
    );
    const api = new ApiEntityPage(page, 'sarvam-ai');
    await api.open();

    const opened = context.waitForEvent('page');
    await api.openInBrunoButton(CONFIG_NAME).click();

    await expect(await opened).toHaveURL(brunoDeepLink(FIXTURE_REPO));
  });

  test('opens the collection tab of a collection from the card', async ({
    page,
  }) => {
    const api = new ApiEntityPage(page, 'sarvam-ai');
    await api.open();

    await api.viewCollectionButton(CONFIG_NAME).click();

    await expect(page).toHaveURL(
      `${entityPath('bruno', CONFIG_NAME)}/collection`,
    );
  });

  test('shows the only collection directly', async ({ page }) => {
    const api = new ApiEntityPage(page, 'sarvam-ai');
    await api.open('/collection');
    const view = new CollectionView(page);

    await view.expectDocsFor(CONFIG_NAME);
    await expect(api.collectionTabs).toHaveCount(0);

    await view.openFullScreenButton.click();
    await expect(view.dialog(CONFIG_TITLE)).toBeVisible();
    await expect(
      view.breadcrumbs.getByRole('link', { name: 'Sarvam AI' }),
    ).toBeVisible();
    await expect(
      view.breadcrumbs.getByRole('link', { name: CONFIG_TITLE }),
    ).toBeVisible();
  });

  test('switches between several collections', async ({ page }) => {
    const api = new ApiEntityPage(page, 'github-rest-api');
    await api.open('/collection');
    const view = new CollectionView(page);

    await expect(api.collectionTab(CONFIG_NAME)).toBeVisible();
    await expect(api.collectionTab(OPENCOLLECTION_NAME)).toBeVisible();

    await api.collectionTab(OPENCOLLECTION_NAME).click();
    await view.expectDocsFor(OPENCOLLECTION_NAME);

    await view.openFullScreenButton.click();
    await expect(view.dialog(OPENCOLLECTION_TITLE)).toBeVisible();
    await expect
      .poll(() => new URL(page.url()).searchParams.get(FULL_SCREEN_PARAM))
      .toBe(`bruno:default/${OPENCOLLECTION_NAME}`);

    await view.closeFullScreenButton.click();
    await expect(api.collectionTab(OPENCOLLECTION_NAME)).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  test('keeps the tab of a full screen deep link', async ({ page }) => {
    await page.goto(
      `${entityPath(
        'api',
        'github-rest-api',
      )}/collection?${FULL_SCREEN_PARAM}=${encodeURIComponent(
        `bruno:default/${OPENCOLLECTION_NAME}`,
      )}`,
    );
    const api = new ApiEntityPage(page, 'github-rest-api');
    const view = new CollectionView(page);
    await expect(view.dialog(OPENCOLLECTION_TITLE)).toBeVisible();

    await view.closeFullScreenButton.click();

    await expect(view.dialog(OPENCOLLECTION_TITLE)).toHaveCount(0);
    await expect(api.collectionTab(OPENCOLLECTION_NAME)).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await view.expectDocsFor(OPENCOLLECTION_NAME);
  });

  test('shows the collection tab empty state', async ({ page }) => {
    await new ApiEntityPage(page, 'e2e-api-without-collections').open(
      '/collection',
    );

    await expect(page.getByText('No Bruno collections yet')).toBeVisible();
  });
});
