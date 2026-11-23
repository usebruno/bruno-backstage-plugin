import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import {
  test,
  expect,
  entityPath,
  uniqueCollectionName,
  SCIM_COLLECTION_URL,
  REPO_ROOT_WITHOUT_MANIFEST,
} from './fixtures';
import {
  analyzeUrl,
  nextButton,
  collectionUrlInput,
  fillMeta,
  next,
  openWizard,
  reachIngestionStep,
} from './wizard';

failOnBrowserErrors();

test.describe('Add Bruno collection wizard', () => {
  test.describe('collection URL step', () => {
    test.beforeEach(async ({ page }) => {
      await openWizard(page);
    });

    test('rejects a value that is not a URL', async ({ page }) => {
      await analyzeUrl(page, 'not a url');

      await expect(page.getByText('Enter a valid URL.')).toBeVisible();
      await expect(nextButton(page)).toBeDisabled();
    });

    test('reports a repository without a Bruno manifest', async ({ page }) => {
      await analyzeUrl(page, REPO_ROOT_WITHOUT_MANIFEST);

      await expect(
        page.getByText(/^No bruno\.json or opencollection\.yaml found/),
      ).toBeVisible();
      await expect(nextButton(page)).toBeDisabled();
    });

    test('finds the manifest of a collection folder', async ({ page }) => {
      await analyzeUrl(page, SCIM_COLLECTION_URL);

      await expect(
        page.getByText('Found bruno.json (version 1).'),
      ).toBeVisible();
      await expect(page.getByText('Bruno (bruno.json)')).toBeVisible();
      await expect(nextButton(page)).toBeEnabled();
    });

    test('clears the verdict when the URL changes', async ({ page }) => {
      await analyzeUrl(page, SCIM_COLLECTION_URL);
      await expect(page.getByText(/^Found bruno\.json/)).toBeVisible();

      await collectionUrlInput(page).fill(`${SCIM_COLLECTION_URL}/`);

      await expect(page.getByText(/^Found bruno\.json/)).toHaveCount(0);
      await expect(nextButton(page)).toBeDisabled();
    });
  });

  test.describe('collection details step', () => {
    test.beforeEach(async ({ page }) => {
      await openWizard(page);
      await analyzeUrl(page, SCIM_COLLECTION_URL);
      await expect(page.getByText(/^Found bruno\.json/)).toBeVisible();
      await next(page);
    });

    test('prefills the name and title from the manifest', async ({ page }) => {
      await expect(page.getByLabel('Entity name')).toHaveValue(
        'bruno-scim-api',
      );
      await expect(page.getByLabel('Display title')).toHaveValue(
        'Bruno SCIM API',
      );
    });

    test('validates the name, title and owner', async ({ page }) => {
      const nextStep = nextButton(page);

      await page.getByLabel('Entity name').fill('not a valid name!');
      await expect(page.getByText(/^Use up to 63 letters/)).toBeVisible();
      await expect(nextStep).toBeDisabled();

      await fillMeta(page, { name: 'valid-name', title: ' ' });
      await expect(
        page.getByText('A display title is required.'),
      ).toBeVisible();
      await expect(nextStep).toBeDisabled();

      await page.getByLabel('Display title').fill('Valid title');
      await expect(nextStep).toBeEnabled();
    });
  });

  test.describe('add directly to the catalog', () => {
    let name: string;

    test.beforeEach(() => {
      name = uniqueCollectionName();
    });

    test.afterEach(async ({ brunoBackend }) => {
      await brunoBackend.deleteCollection(name);
    });

    test('registers the collection and shows it in the catalog', async ({
      page,
      brunoBackend,
    }) => {
      const title = `E2E ${name}`;
      await reachIngestionStep(page, SCIM_COLLECTION_URL, {
        name,
        title,
        partOf: [{ search: 'SCIM', option: 'SCIM 2.0 Provisioning API' }],
      });

      await page
        .getByRole('radio', { name: /Add Entity directly to catalog/ })
        .check();
      await next(page);

      await expect(page.getByText(`bruno:default/${name}`)).toBeVisible();
      await expect(
        page.getByText('api:default/scim-provisioning-api'),
      ).toBeVisible();
      await expect(page.getByText('group:default/guests')).toBeVisible();

      await page.getByRole('button', { name: 'Create Bruno Entity' }).click();

      await expect(page.getByText('Bruno entity created:')).toBeVisible();
      await expect(page.getByRole('link', { name: title })).toBeVisible();

      await brunoBackend.waitForEntity(name);

      await page.getByRole('link', { name: title }).click();
      await expect(page).toHaveURL(entityPath('bruno', name));
      await expect(
        page.getByRole('heading', { name: title }).first(),
      ).toBeVisible();
      await expect(
        page.getByRole('link', { name: 'scim-provisioning-api' }).first(),
      ).toBeVisible();

      await page.goto('/bruno');
      await expect(
        page.getByRole('link', { name: title, exact: true }),
      ).toBeVisible();
    });
  });
});
