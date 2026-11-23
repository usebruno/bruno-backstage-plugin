import { readFile } from 'node:fs/promises';
import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import { test, expect } from '../../support/fixtures';
import { FIXTURE_REPO, collectionUrl } from '../../support/github';

failOnBrowserErrors();

const BRU_URL = collectionUrl('bru-collection');
const NAME = 'e2e-pull-request-collection';
const META = { name: NAME, title: 'E2E pull request collection' };

test.describe('Create pull request flow', () => {
  test('offers both registration flows with the pull request recommended', async ({
    wizard,
  }) => {
    await wizard.goToRegistration(BRU_URL, META);

    await expect(wizard.flowPicker).toContainText(
      'Create Pull Request (recommended)',
    );
    await expect(wizard.flowPicker).toContainText(
      'Add Entity directly to catalog',
    );
    await expect(wizard.pullRequestFlow).toBeChecked();
    await expect(wizard.addToCatalogFlow).not.toBeChecked();
  });

  test.describe('review step', () => {
    test.beforeEach(async ({ wizard }) => {
      await wizard.goToPullRequest(BRU_URL, META);
    });

    test('previews the pull request and the descriptor', async ({ wizard }) => {
      await expect(wizard.prTitleInput).toHaveValue(
        `Register "${NAME}" bruno collection in Backstage`,
      );
      await expect(wizard.prBodyInput).toHaveValue(
        /^This pull request adds a `catalog-info\.yaml` file/,
      );
      await expect(wizard.prPreview).toContainText(
        `${FIXTURE_REPO}/catalog-info.yaml`,
      );
      await expect(wizard.prPreview).toContainText(`name: ${NAME}`);
      await expect(wizard.prPreview).toContainText(`url: ${BRU_URL}`);
      await expect(wizard.prSubmitButton).toBeEnabled();
    });

    test('validates the pull request title', async ({ wizard }) => {
      await wizard.prTitleInput.fill('');
      await expect(wizard.prTitleField).toContainText(
        'A pull request title is required.',
      );
      await expect(wizard.prSubmitButton).toBeDisabled();

      await wizard.prTitleInput.fill('a'.repeat(256));
      await expect(wizard.prTitleField).toContainText(
        'The title must be at most 255 characters.',
      );
      await expect(wizard.prSubmitButton).toBeDisabled();
    });

    test('downloads the previewed descriptor', async ({ page, wizard }) => {
      const downloadPromise = page.waitForEvent('download');
      await wizard.prDownloadButton.click();
      const download = await downloadPromise;

      expect(download.suggestedFilename()).toBe('catalog-info.yaml');
      const content = await readFile(await download.path(), 'utf8');
      expect(content).toContain('kind: Bruno');
      expect(content).toContain(`name: ${NAME}`);
      expect(content).toContain(`url: ${BRU_URL}`);
      expect(content).toContain('owner: group:default/guests');
    });

    test('goes back to the flow picker', async ({ wizard }) => {
      await wizard.prBackButton.click();

      await expect(wizard.flowPicker).toBeVisible();
      await expect(wizard.pullRequestFlow).toBeChecked();
    });
  });

  test('offers only the download for a GitLab repository', async ({
    page,
    wizard,
  }) => {
    await page.route('**/api/bruno/collections/probe', route =>
      route.fulfill({
        json: {
          found: true,
          manifest: {
            format: 'bru',
            manifestPath: 'bruno.json',
            rootPrefix: '',
            name: 'gitlab-collection',
            title: 'GitLab collection',
            version: '1',
          },
        },
      }),
    );

    await wizard.goToPullRequest(
      'https://gitlab.com/acme/payments/-/tree/main/collection',
      META,
    );

    await expect(
      page.getByText('Pull requests are not supported for GitLab'),
    ).toBeVisible();
    await expect(wizard.prSubmitButton).toBeDisabled();
    await expect(wizard.prDownloadButton).toBeEnabled();
  });
});
