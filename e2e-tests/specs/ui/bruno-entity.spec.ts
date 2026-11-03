import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import { test, expect } from '../../support/fixtures';
import { FIXTURE_REPO, brunoDeepLink } from '../../support/github';
import { ApiEntityPage } from '../../support/pages/ApiEntityPage';
import {
  BrunoEntityPage,
  entityPath,
} from '../../support/pages/BrunoEntityPage';

failOnBrowserErrors();

const NAME = 'e2e-bru-collection';
const TITLE = 'E2E Bru Collection (config)';

test.describe('Bruno entity page', () => {
  test('has an Overview and a Collection tab', async ({ page }) => {
    const entity = new BrunoEntityPage(page, NAME);
    await entity.open();
    await entity.expectTitle(TITLE);
    await expect(entity.tab('Overview')).toBeVisible();

    await entity.tab('Collection').click();

    await expect(page).toHaveURL(`${entityPath('bruno', NAME)}/collection`);
  });

  test('renders the collection docs in the info card', async ({ page }) => {
    const entity = new BrunoEntityPage(page, NAME);
    await entity.open();

    await expect(entity.openInBrunoButton).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Overview', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'E2E Bru Collection', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('Requests against the', { exact: false }),
    ).toBeVisible();
    await expect(entity.docsEmpty).toHaveCount(0);
  });

  for (const name of ['e2e-opencollection', 'qa-no-manifest']) {
    test(`shows that ${name} has no docs`, async ({ page }) => {
      const entity = new BrunoEntityPage(page, name);
      await entity.open();

      await expect(entity.docsEmpty).toHaveText('This collection has no docs.');
    });
  }

  test('opens the collection in Bruno', async ({ page, context }) => {
    await context.route('https://fetch.usebruno.com/**', route =>
      route.fulfill({ body: '' }),
    );
    const entity = new BrunoEntityPage(page, NAME);
    await entity.open();

    const opened = context.waitForEvent('page');
    await entity.openInBrunoButton.click();

    await expect(await opened).toHaveURL(brunoDeepLink(FIXTURE_REPO));
  });

  test('lists the associated APIs', async ({ page }) => {
    const entity = new BrunoEntityPage(page, NAME);
    await entity.open();

    await expect(page.getByText('Associated APIs')).toBeVisible();
    for (const column of ['Name', 'Owner', 'Type', 'Lifecycle']) {
      await expect(
        page.getByRole('columnheader', { name: column, exact: true }).first(),
      ).toBeVisible();
    }
    const github = page
      .getByRole('row')
      .filter({ has: page.getByRole('link', { name: 'GitHub REST API' }) });
    await expect(github).toContainText('guests');
    await expect(github).toContainText('openapi');
    await expect(github).toContainText('production');
    await expect(github).toContainText(
      'Repository, user and search endpoints of the GitHub REST API.',
    );
    await expect(
      page
        .getByRole('row')
        .filter({ has: page.getByRole('link', { name: 'Sarvam AI' }) }),
    ).toBeVisible();
  });

  test('appears on the owner and the API pages', async ({ page }) => {
    await page.goto(entityPath('group', 'guests'));
    await expect(
      page
        .getByRole('link')
        .filter({ hasText: /COLLECTIONS?/ })
        .filter({ hasText: 'Bruno' }),
    ).toBeVisible();

    const api = new ApiEntityPage(page, 'github-rest-api');
    await api.open();
    await expect(api.viewCollectionButton(NAME)).toBeVisible();
  });
});
