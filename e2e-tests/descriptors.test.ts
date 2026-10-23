import { failOnBrowserErrors } from '@backstage/e2e-test-utils/playwright';
import { test, expect, entityPath, QA_REPO } from './fixtures';

failOnBrowserErrors();

const ORIGIN_ANNOTATION = 'usebruno.com/origin';
const MANAGED_BY_LOCATION = 'backstage.io/managed-by-location';

test.describe('Bruno descriptors', () => {
  test.describe('valid descriptors', () => {
    test('inherits the title from bruno.json and links the API', async ({
      page,
      brunoBackend,
    }) => {
      await brunoBackend.waitForEntity('qa-github-rest-api', e =>
        Boolean(e.spec.definition),
      );
      const entity = await brunoBackend.entity('qa-github-rest-api');
      expect(entity.metadata.title).toBe('GitHub REST Collection');
      expect(entity.metadata.annotations[ORIGIN_ANNOTATION]).toBe('file');

      await page.goto(entityPath('bruno', 'qa-github-rest-api'));
      await expect(
        page.getByRole('heading', { name: 'GitHub REST Collection' }).first(),
      ).toBeVisible();
      await expect(
        page.getByRole('link', { name: 'guests' }).first(),
      ).toBeVisible();
      await expect(
        page.getByRole('row').filter({ hasText: 'GitHub REST API' }),
      ).toBeVisible();
    });

    test('derives the URL from the location when spec.url is missing', async ({
      brunoBackend,
    }) => {
      await brunoBackend.waitForEntity('qa-scim-provisioning', e =>
        Boolean(e.spec.definition),
      );
      const entity = await brunoBackend.entity('qa-scim-provisioning');

      expect(entity.spec.url).toBe(
        `${QA_REPO}/tree/main/bruno-scim-api-collection/scim-collection/`,
      );
      expect(entity.metadata.annotations[ORIGIN_ANNOTATION]).toBe('descriptor');
      expect(entity.relations).toContainEqual(
        expect.objectContaining({
          type: 'ownedBy',
          targetRef: 'user:default/guest',
        }),
      );
    });

    test('keeps the metadata authored in the descriptor', async ({
      page,
      brunoBackend,
    }) => {
      await brunoBackend.waitForEntity('qa-bruno-e2e-demo', e =>
        Boolean(e.spec.definition),
      );
      const entity = await brunoBackend.entity('qa-bruno-e2e-demo');

      expect(entity.metadata).toMatchObject({
        title: 'QA Bruno E2E Demo (title from descriptor)',
        description:
          'Description set in catalog-info.yaml, overriding the collection manifest.',
        version: '9.9.9',
        tags: ['qa', 'opencollection'],
        links: [{ url: 'https://docs.usebruno.com', title: 'Bruno Docs' }],
      });

      await page.goto(entityPath('bruno', 'qa-bruno-e2e-demo'));
      await expect(
        page.getByRole('row').filter({ hasText: 'GitHub REST API' }),
      ).toBeVisible();
      await expect(
        page.getByRole('row').filter({ hasText: 'Sarvam AI' }),
      ).toBeVisible();
    });

    test('ingests a descriptor without owner or partOf', async ({
      page,
      brunoBackend,
    }) => {
      await brunoBackend.waitForEntity('qa-orders-api', e =>
        Boolean(e.spec.definition),
      );
      const entity = await brunoBackend.entity('qa-orders-api');
      expect(entity.metadata.title).toBe('Orders Collection');
      expect(entity.relations).toEqual([]);

      await page.goto(entityPath('bruno', 'qa-orders-api'));
      await expect(page.getByText('Associated APIs')).toBeVisible();
      await expect(
        page.getByText('No Bruno collection documents this API yet.'),
      ).toBeVisible();
    });

    test('resolves collection URLs that contain %20', async ({
      brunoBackend,
    }) => {
      for (const name of ['qa-orders-api', 'qa-bruno-e2e-demo']) {
        await brunoBackend.waitForEntity(name, e => Boolean(e.spec.definition));
        const entity = await brunoBackend.entity(name);
        expect(entity.spec.url).toContain('%20');
        expect(entity.spec.requestCount).toBeGreaterThan(0);
      }
    });

    for (const name of ['qa-pinned-ref', 'qa-repo-root-ref']) {
      test(`reads the collection of ${name}`, async ({
        page,
        brunoBackend,
      }) => {
        await brunoBackend.waitForEntity(name, e => Boolean(e.spec.definition));
        const entity = await brunoBackend.entity(name);
        expect(entity.spec.requestCount).toBeGreaterThan(0);

        await page.goto(`${entityPath('bruno', name)}/collection-docs`);
        const docs = page.frameLocator('iframe[title="Collection Docs"]');
        await expect(docs.getByText('Requests').first()).toBeVisible();
      });
    }

    test('overwrites an authored definition and request count', async ({
      brunoBackend,
    }) => {
      await brunoBackend.waitForEntity(
        'qa-authored-definition',
        e => e.spec.definition !== 'authored-definition',
      );
      const entity = await brunoBackend.entity('qa-authored-definition');

      expect(entity.spec.definition).toContain('opencollection:');
      expect(entity.spec.requestCount).not.toBe(9999);
    });
  });

  test.describe('invalid and edge-case descriptors', () => {
    for (const { name, error } of [
      {
        name: 'qa-missing-type',
        error: "/spec must have required property 'type'",
      },
      {
        name: 'qa-wrong-api-version',
        error:
          'No processor recognized the entity bruno:default/qa-wrong-api-version',
      },
      {
        name: 'QA Invalid Name',
        error: '"metadata.name" is not valid',
      },
      {
        name: 'qa-file-missing-url',
        error:
          'spec.url is required when the entity is loaded from a file location',
      },
    ]) {
      test(`rejects ${name}`, async ({ brunoBackend }) => {
        await expect
          .poll(
            async () => (await brunoBackend.processingErrors(name)).join('\n'),
            {
              timeout: 60_000,
            },
          )
          .toContain(error);
        expect(await brunoBackend.entity(name)).toBeUndefined();
      });
    }

    test('keeps a relation to an unknown API but does not list it', async ({
      page,
      brunoBackend,
    }) => {
      await brunoBackend.waitForEntity('qa-unknown-api-part-of', e =>
        Boolean(e.spec.definition),
      );
      const entity = await brunoBackend.entity('qa-unknown-api-part-of');
      const partOf = entity.relations
        .filter((r: { type: string }) => r.type === 'partOf')
        .map((r: { targetRef: string }) => r.targetRef);
      expect(partOf).toEqual(['api:default/does-not-exist']);

      await page.goto(entityPath('bruno', 'qa-unknown-api-part-of'));
      await expect(
        page.getByText('No Bruno collection documents this API yet.'),
      ).toBeVisible();
    });

    test('ingests an unparseable owner without an owner relation', async ({
      brunoBackend,
    }) => {
      await brunoBackend.waitForEntity('qa-unparseable-owner', e =>
        Boolean(e.spec.definition),
      );
      const entity = await brunoBackend.entity('qa-unparseable-owner');
      expect(entity.relations).toEqual([]);
    });

    for (const name of [
      'qa-missing-path',
      'qa-no-manifest-url',
      'qa-no-manifest',
    ]) {
      test(`ingests ${name} without collection metadata`, async ({
        page,
        brunoBackend,
      }) => {
        await brunoBackend.waitForEntity(name, e =>
          Boolean(e.metadata.annotations?.[ORIGIN_ANNOTATION]),
        );
        const entity = await brunoBackend.entity(name);
        expect(entity.metadata.title).toBeUndefined();
        expect(entity.spec.definition).toBeUndefined();

        await page.goto(`${entityPath('bruno', name)}/collection-docs`);
        await expect(page.getByText('No collection docs yet')).toBeVisible();
      });
    }

    test('shows that docs could not be generated for a broken manifest', async ({
      page,
      brunoBackend,
    }) => {
      await brunoBackend.waitForEntity('qa-broken-manifest', e =>
        Boolean(e.metadata.annotations?.[ORIGIN_ANNOTATION]),
      );

      await page.goto(
        `${entityPath('bruno', 'qa-broken-manifest')}/collection-docs`,
      );
      await expect(
        page.getByText('Collection docs could not be generated'),
      ).toBeVisible();
    });

    test('keeps one of two descriptors that share a name', async ({
      brunoBackend,
    }) => {
      const urlByFile: Record<string, string> = {
        'valid.yaml': `${QA_REPO}/tree/main/github-rest-api-collection`,
        'invalid.yaml': `${QA_REPO}/tree/main/bruno-scim-api-collection/scim-collection`,
      };
      await brunoBackend.waitForEntity('qa-duplicate', e =>
        Boolean(e.spec.definition),
      );
      const entity = await brunoBackend.entity('qa-duplicate');
      const file = String(entity.metadata.annotations[MANAGED_BY_LOCATION])
        .split('/')
        .pop() as string;

      expect(Object.keys(urlByFile)).toContain(file);
      expect(entity.spec.url).toBe(urlByFile[file]);
    });
  });
});
