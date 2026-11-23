import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import {
  test,
  expect,
  uniqueCollectionName,
  QA_REPO,
  SCIM_COLLECTION_URL,
} from './fixtures';
import {
  analyzeUrl,
  collectionUrlInput,
  fillMeta,
  next,
  nextButton,
  openWizard,
  reachIngestionStep,
} from './wizard';

const OPEN_COLLECTION_URL = `${QA_REPO}/tree/main/genui-collection/collection`;

test.describe('Add Bruno collection wizard edge cases', () => {
  test.describe('collection URL step', () => {
    failOnBrowserErrors();

    test.beforeEach(async ({ page }) => {
      await openWizard(page);
    });

    for (const { url, message } of [
      {
        url: 'https://example.com/owner/repo',
        message: 'Enter a GitHub, GitLab, or Bitbucket repository URL.',
      },
      {
        url: `${QA_REPO}/blob/main/github-rest-api-collection/bruno.json`,
        message: 'Enter a repository URL, not a file (/blob/) URL.',
      },
      {
        url: 'https://github.com/vasharma05-bruno',
        message: 'URL must include owner and repository (owner/repo).',
      },
    ]) {
      test(`rejects ${url}`, async ({ page }) => {
        await analyzeUrl(page, url);

        await expect(page.getByText(message)).toBeVisible();
        await expect(nextButton(page)).toBeDisabled();
      });
    }

    for (const { label, url } of [
      {
        label: 'a bare repository URL',
        url: 'https://github.com/bruno-collections/bruno-sarvamai',
      },
      {
        label: 'a URL pinned to a commit',
        url: `${QA_REPO}/tree/846c06191726869826e2352a950c54c23609f679/github-rest-api-collection`,
      },
      {
        label: 'a top-level collection folder',
        url: `${QA_REPO}/tree/main/Webinar-Best-Practices-Feb-2026-BRU`,
      },
      {
        label: 'a repository root with a branch',
        url: 'https://github.com/bruno-collections/bruno-sarvamai/tree/main',
      },
    ]) {
      test(`finds the manifest for ${label}`, async ({ page }) => {
        await analyzeUrl(page, url);

        await expect(
          page.getByText(/^Found (bruno\.json|opencollection\.yml)/),
        ).toBeVisible();
        await expect(nextButton(page)).toBeEnabled();
      });
    }

    test('finds an opencollection.yml', async ({ page }) => {
      await analyzeUrl(page, OPEN_COLLECTION_URL);

      await expect(page.getByText(/^Found opencollection\.yml/)).toBeVisible();
      await expect(page.getByText('OpenCollection (YAML)')).toBeVisible();
      await expect(nextButton(page)).toBeEnabled();
    });
  });

  test.describe('collection details step', () => {
    failOnBrowserErrors();

    test.beforeEach(async ({ page }) => {
      await openWizard(page);
      await analyzeUrl(page, SCIM_COLLECTION_URL);
      await expect(page.getByText(/^Found bruno\.json/)).toBeVisible();
      await next(page);
    });

    test('rejects a name longer than 63 characters', async ({ page }) => {
      await page.getByLabel('Entity name').fill('a'.repeat(64));

      await expect(page.getByText(/^Use up to 63 letters/)).toBeVisible();
      await expect(nextButton(page)).toBeDisabled();
    });

    test('rejects a title longer than 255 characters', async ({ page }) => {
      await fillMeta(page, { name: 'valid-name', title: 'a'.repeat(256) });

      await expect(
        page.getByText('A title is at most 255 characters.'),
      ).toBeVisible();
      await expect(nextButton(page)).toBeDisabled();
    });

    test('keeps the values when going back', async ({ page }) => {
      await fillMeta(page, { name: 'e2e-kept-name', title: 'Kept title' });
      await next(page);
      await page.getByRole('button', { name: 'Back' }).last().click();

      await expect(page.getByLabel('Entity name')).toHaveValue('e2e-kept-name');
      await expect(page.getByLabel('Display title')).toHaveValue('Kept title');
    });
  });

  test.describe('create pull request flow', () => {
    failOnBrowserErrors();

    test.beforeEach(async ({ page }) => {
      await reachIngestionStep(page, SCIM_COLLECTION_URL, {
        name: 'e2e-pull-request-edge-case',
        title: 'E2E pull request edge case',
      });
      await next(page);
    });

    test('includes spec.url for a collection in a sub-folder', async ({
      page,
    }) => {
      await expect(page.getByText(`url: ${SCIM_COLLECTION_URL}`)).toBeVisible();
    });

    test('rejects a pull request title longer than 255 characters', async ({
      page,
    }) => {
      await page.getByLabel('Pull request title').fill('a'.repeat(256));

      await expect(
        page.getByText('The title must be at most 255 characters.'),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Create pull request' }),
      ).toBeDisabled();
    });
  });

  test.describe('add directly to the catalog', () => {
    const created: string[] = [];

    test.afterEach(async ({ brunoBackend }) => {
      for (const name of created.splice(0)) {
        await brunoBackend.deleteCollection(name);
      }
    });

    async function submitDirectly(
      page: Parameters<typeof reachIngestionStep>[0],
      name: string,
    ) {
      await reachIngestionStep(page, SCIM_COLLECTION_URL, {
        name,
        title: `E2E ${name}`,
      });
      await page
        .getByRole('radio', { name: /Add Entity directly to catalog/ })
        .check();
      await next(page);
      await page.getByRole('button', { name: 'Create Bruno Entity' }).click();
    }

    test.describe(() => {
      failOnBrowserErrors();

      test('starts over and goes to the dashboard after creating', async ({
        page,
      }) => {
        const name = uniqueCollectionName();
        created.push(name);
        await submitDirectly(page, name);
        await expect(page.getByText('Bruno entity created:')).toBeVisible();

        await page.getByRole('button', { name: 'Start over' }).click();
        await expect(collectionUrlInput(page)).toHaveValue('');
        await expect(page.getByText('Enter the collection URL')).toBeVisible();

        const second = uniqueCollectionName();
        created.push(second);
        await submitDirectly(page, second);
        await expect(page.getByText('Bruno entity created:')).toBeVisible();

        await page
          .getByRole('button', { name: 'Go to Bruno Dashboard' })
          .click();
        await expect(page).toHaveURL(/\/bruno(\?|$)/);
      });
    });

    test('refuses a name already added from the UI', async ({
      page,
      brunoBackend,
    }) => {
      const name = uniqueCollectionName();
      created.push(name);
      await brunoBackend.createCollection({ name, title: `E2E ${name}` });

      await submitDirectly(page, name);

      await expect(
        page.getByText(/has already been added from the Bruno UI/),
      ).toBeVisible();
    });

    test('refuses a name that already exists in the catalog', async ({
      page,
      brunoBackend,
    }) => {
      await brunoBackend.waitForEntity('qa-github-rest-api');

      await submitDirectly(page, 'qa-github-rest-api');

      await expect(
        page.getByText(
          /bruno:default\/qa-github-rest-api already exists in the catalog/,
        ),
      ).toBeVisible();
    });
  });

  test.describe('URLs Backstage cannot read', () => {
    test.beforeEach(async ({ page }) => {
      await openWizard(page);
    });

    test('reports a URL Backstage cannot read', async ({ page }) => {
      await analyzeUrl(
        page,
        'https://github.com/vasharma05-bruno/this-repo-does-not-exist/tree/main/collection',
      );

      await expect(
        page.getByText(/^Backstage could not read this URL/),
      ).toBeVisible();
      await expect(nextButton(page)).toBeDisabled();
    });
  });
});
