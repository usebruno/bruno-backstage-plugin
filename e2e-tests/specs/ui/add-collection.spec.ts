import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import { test, expect } from '../../support/fixtures';
import { collectionUrl } from '../../support/github';
import { entityPath } from '../../support/pages/BrunoEntityPage';

const BRU_URL = collectionUrl('bru-collection');
const OPENCOLLECTION_URL = collectionUrl('opencollection%20demo');
const SARVAM_REPO = 'https://github.com/bruno-collections/bruno-sarvamai';
const PINNED_URL =
  'https://github.com/usebruno/bruno-backstage-plugin/tree/7945a3724946a70d88c26f4ed128bf6d9069a6ca/e2e-tests/collections/bru-collection';

test.describe('Add Bruno collection wizard', () => {
  test.describe('collection URL step', () => {
    failOnBrowserErrors();

    test.beforeEach(async ({ wizard }) => {
      await wizard.open();
    });

    test('shows the wizard and its introduction', async ({ page }) => {
      await expect(
        page.getByRole('heading', { name: 'Add Bruno Collection' }),
      ).toBeVisible();
      await expect(page.getByText('Enter the collection URL')).toBeVisible();
      await expect(
        page.getByText('Add a Bruno collection to the Catalog'),
      ).toBeVisible();
      await expect(
        page.getByRole('link', { name: 'Learn more about Bruno Entities' }),
      ).toHaveAttribute('href', 'https://docs.usebruno.com/backstage/');
    });

    for (const { url, message } of [
      { url: 'not a url', message: 'Enter a valid URL.' },
      {
        url: 'https://example.com/owner/repo',
        message: 'Enter a GitHub, GitLab, or Bitbucket repository URL.',
      },
      {
        url: 'https://github.com/usebruno/bruno-backstage-plugin/blob/main/package.json',
        message: 'Enter a repository URL, not a file (/blob/) URL.',
      },
      {
        url: 'https://github.com/usebruno',
        message: 'URL must include owner and repository (owner/repo).',
      },
      {
        url: 'https://gitlab.com/acme',
        message: 'URL must include a group and project (group/project).',
      },
    ]) {
      test(`rejects ${url}`, async ({ wizard }) => {
        await wizard.analyze(url);

        await expect(wizard.verdict).toHaveText(message);
        await expect(wizard.urlNextButton).toBeDisabled();
      });
    }

    test('finds the bruno.json of a collection folder', async ({ wizard }) => {
      await wizard.analyze(BRU_URL);

      await expect(wizard.verdict).toHaveText('Found bruno.json (version 1).');
      await expect(wizard.manifestDetails).toContainText('E2E Bru Collection');
      await expect(wizard.manifestDetails).toContainText('Bruno (bruno.json)');
      await expect(wizard.manifestDetails).toContainText(
        'Bru collection for the Bruno Backstage E2E suite.',
      );
      await expect(wizard.urlNextButton).toBeEnabled();
    });

    for (const { label, url } of [
      { label: 'a bare repository URL', url: SARVAM_REPO },
      { label: 'a URL pinned to a commit', url: PINNED_URL },
      {
        label: 'a repository root with a branch',
        url: `${SARVAM_REPO}/tree/main`,
      },
    ]) {
      test(`finds the manifest for ${label}`, async ({ wizard }) => {
        await wizard.analyze(url);

        await wizard.expectFound();
        await expect(wizard.urlNextButton).toBeEnabled();
      });
    }

    test('finds an opencollection.yml', async ({ wizard }) => {
      await wizard.analyze(OPENCOLLECTION_URL);

      await expect(wizard.verdict).toHaveText(/^Found opencollection\.yml/);
      await expect(wizard.manifestDetails).toContainText(
        'OpenCollection (YAML)',
      );
      await expect(wizard.urlNextButton).toBeEnabled();
    });

    test('reports a folder without a manifest', async ({ wizard }) => {
      await wizard.analyze(collectionUrl('no-manifest'));

      await expect(wizard.verdict).toHaveText(
        /^No bruno\.json or opencollection\.ya?ml found at this URL/,
      );
      await expect(wizard.urlNextButton).toBeDisabled();
    });

    test('clears the verdict when the URL changes', async ({ wizard }) => {
      await wizard.analyze(BRU_URL);
      await wizard.expectFound();

      await wizard.urlInput.fill(`${BRU_URL}/`);

      await expect(wizard.verdict).toHaveCount(0);
      await expect(wizard.urlNextButton).toBeDisabled();
    });
  });

  test('reports a URL Backstage cannot read', async ({ wizard }) => {
    await wizard.open();
    await wizard.analyze(collectionUrl('does-not-exist'));

    await expect(wizard.verdict).toHaveText(
      /^Backstage could not read this URL/,
    );
    await expect(wizard.urlNextButton).toBeDisabled();
  });

  test.describe('collection details step', () => {
    failOnBrowserErrors();

    test.beforeEach(async ({ wizard }) => {
      await wizard.goToDescribe(BRU_URL);
    });

    test('prefills the name and title from the manifest', async ({
      wizard,
    }) => {
      await expect(wizard.nameInput).toHaveValue('e2e-bru-collection');
      await expect(wizard.titleInput).toHaveValue('E2E Bru Collection');
      await expect(wizard.urlSummary).toHaveText(BRU_URL);
    });

    test('validates the name, title and owner', async ({ wizard }) => {
      await wizard.nameInput.fill('');
      await expect(wizard.describeNextButton).toBeDisabled();

      await wizard.nameInput.fill('not a valid name!');
      await expect(wizard.nameField).toContainText(/Use up to 63 letters/);
      await expect(wizard.describeNextButton).toBeDisabled();

      await wizard.nameInput.fill('a'.repeat(64));
      await expect(wizard.nameField).toContainText(/Use up to 63 letters/);

      await wizard.nameInput.fill('valid-name');
      await wizard.titleInput.fill(' ');
      await expect(wizard.titleField).toContainText(
        'A display title is required.',
      );
      await expect(wizard.describeNextButton).toBeDisabled();

      await wizard.titleInput.fill('a'.repeat(256));
      await expect(wizard.titleField).toContainText(
        'A title is at most 255 characters.',
      );
      await expect(wizard.describeNextButton).toBeDisabled();

      await wizard.titleInput.fill('Valid title');
      await expect(wizard.describeNextButton).toBeDisabled();

      await wizard.pick(wizard.ownerInput, 'guests', 'guests');
      await expect(wizard.describeNextButton).toBeEnabled();
    });

    test('searches owners and APIs', async ({ page, wizard }) => {
      await wizard.pick(wizard.partOfInput, 'GitHub', 'GitHub REST API');
      await wizard.pick(wizard.partOfInput, 'Sarvam', 'Sarvam AI');
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('bruno-fields-part-of')).toContainText(
        'GitHub REST API',
      );
      await expect(page.getByTestId('bruno-fields-part-of')).toContainText(
        'Sarvam AI',
      );

      await wizard.pick(wizard.ownerInput, 'alice', 'Alice Admin');
      await expect(wizard.ownerInput).toHaveValue('Alice Admin');

      await wizard.pick(wizard.ownerInput, 'bruno-editors', 'bruno-editors');
      await expect(wizard.ownerInput).toHaveValue('bruno-editors');
    });

    test('keeps the values when going back', async ({ wizard }) => {
      await wizard.describe({ name: 'e2e-kept-name', title: 'Kept title' });
      await expect(wizard.flowPicker).toBeVisible();
      await expect(wizard.describeSummary).toHaveText(
        'Kept title (e2e-kept-name)',
      );

      await wizard.flowBackButton.click();
      await expect(wizard.nameInput).toHaveValue('e2e-kept-name');
      await expect(wizard.titleInput).toHaveValue('Kept title');

      await wizard.describeBackButton.click();
      await expect(wizard.urlInput).toHaveValue(BRU_URL);
    });
  });

  test.describe('add directly to the catalog', () => {
    test.describe(() => {
      failOnBrowserErrors();

      test('registers the collection and shows it in the catalog', async ({
        page,
        backend,
        uiCollection,
        wizard,
      }) => {
        const name = uiCollection.register(uiCollection.uniqueName());
        const title = `E2E ${name}`;
        await wizard.goToRegistration(BRU_URL, {
          name,
          title,
          partOf: [{ search: 'GitHub', option: 'GitHub REST API' }],
        });
        await wizard.addToCatalogFlow.check();
        await wizard.flowNextButton.click();

        for (const value of [
          BRU_URL,
          `bruno:default/${name}`,
          title,
          'api:default/github-rest-api',
          'group:default/guests',
        ]) {
          await expect(wizard.runtimeSummary).toContainText(value);
        }

        await wizard.runtimeSubmitButton.click();

        await expect(wizard.entityCreated).toContainText(
          'Bruno entity created:',
        );
        await expect(wizard.entityAppearsSoon).toHaveText(
          'It appears in the catalog shortly.',
        );

        await backend.waitForEntity(
          name,
          entity =>
            entity.metadata.annotations?.['usebruno.com/origin'] === 'ui' &&
            (entity.relations ?? []).some(
              relation =>
                relation.type === 'partOf' &&
                relation.targetRef === 'api:default/github-rest-api',
            ),
        );

        await wizard.entityCreated.getByRole('link', { name: title }).click();
        await expect(page).toHaveURL(entityPath('bruno', name));
        await expect(
          page.getByRole('heading', { name: title }).first(),
        ).toBeVisible();
      });

      test('starts over and goes to the dashboard after creating', async ({
        page,
        uiCollection,
        wizard,
      }) => {
        const first = uiCollection.register(uiCollection.uniqueName());
        await wizard.submitDirectly(BRU_URL, {
          name: first,
          title: `E2E ${first}`,
        });
        await expect(wizard.entityCreated).toBeVisible();

        await wizard.startOverButton.click();
        await expect(wizard.urlInput).toHaveValue('');
        await expect(wizard.urlInput).toBeVisible();

        const second = uiCollection.register(uiCollection.uniqueName());
        await wizard.submitDirectly(BRU_URL, {
          name: second,
          title: `E2E ${second}`,
        });
        await expect(wizard.entityCreated).toBeVisible();

        await wizard.goToDashboardButton.click();
        await expect(page).toHaveURL(/\/bruno(\?|$)/);
      });
    });

    test('refuses a name already added from the UI', async ({
      uiCollection,
      wizard,
    }) => {
      const name = await uiCollection.create();

      await wizard.submitDirectly(BRU_URL, { name, title: `E2E ${name}` });

      await expect(wizard.runtimeError).toContainText(
        `Could not create the Bruno entity: A collection named "${name}" has already been added from the Bruno UI`,
      );
    });

    test('refuses a name taken by a catalog descriptor', async ({ wizard }) => {
      await wizard.submitDirectly(BRU_URL, {
        name: 'qa-github-rest-api',
        title: 'Taken',
      });

      await expect(wizard.runtimeError).toContainText(
        'bruno:default/qa-github-rest-api already exists in the catalog.',
      );
    });

    test('refuses a name defined in app-config.yaml', async ({ wizard }) => {
      await wizard.submitDirectly(BRU_URL, {
        name: 'e2e-bru-collection',
        title: 'Taken',
      });

      await expect(wizard.runtimeError).toContainText(
        'A collection named "e2e-bru-collection" is already defined in app-config.yaml',
      );
    });
  });
});
