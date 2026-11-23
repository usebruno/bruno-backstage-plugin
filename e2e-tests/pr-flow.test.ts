import { readFile } from 'node:fs/promises';
import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import { test, expect, SCIM_COLLECTION_URL } from './fixtures';
import { next, reachIngestionStep } from './wizard';

failOnBrowserErrors();

const NAME = 'e2e-pull-request-collection';

test.describe('Create pull request flow', () => {
  test.beforeEach(async ({ page }) => {
    await reachIngestionStep(page, SCIM_COLLECTION_URL, {
      name: NAME,
      title: 'E2E pull request collection',
    });
  });

  test('is the recommended default', async ({ page }) => {
    await expect(
      page.getByRole('radio', { name: /Create Pull Request \(recommended\)/ }),
    ).toBeChecked();
  });

  test('previews the descriptor and validates the pull request title', async ({
    page,
  }) => {
    await next(page);

    await expect(
      page.getByText(
        'https://github.com/bruno-collections/bruno-scim-api-collection/catalog-info.yaml',
      ),
    ).toBeVisible();
    await expect(page.getByText(`name: ${NAME}`)).toBeVisible();

    const prTitle = page.getByLabel('Pull request title');
    await expect(prTitle).toHaveValue(
      `Add catalog-info.yaml for Bruno collection ${NAME}`,
    );
    const createButton = page.getByRole('button', {
      name: 'Create pull request',
    });
    await expect(createButton).toBeEnabled();

    await prTitle.fill('');
    await expect(
      page.getByText('A pull request title is required.'),
    ).toBeVisible();
    await expect(createButton).toBeDisabled();
  });

  test('downloads the catalog descriptor', async ({ page }) => {
    await next(page);

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download' }).click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toBe('catalog-info.yaml');
    const content = await readFile(await download.path(), 'utf8');
    expect(content).toContain('kind: Bruno');
    expect(content).toContain(`name: ${NAME}`);
    expect(content).toContain('owner: group:default/guests');
  });

  test('goes back to the flow picker', async ({ page }) => {
    await next(page);
    await page.getByRole('button', { name: 'Back' }).last().click();

    await expect(
      page.getByRole('radiogroup', { name: 'How to register the collection' }),
    ).toBeVisible();
  });
});
