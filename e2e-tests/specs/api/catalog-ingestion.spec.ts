import { test, expect } from '../../support/fixtures';
import {
  hasDefinition,
  isProcessed,
  type CatalogEntity,
} from '../../support/backend';
import {
  URL_LOCATION_TARGET,
  collectionUrl,
  fixtureUrl,
} from '../../support/github';

const ORIGIN = 'usebruno.com/origin';
const OMITTED = 'usebruno.com/definition-omitted';
const SOURCE_LOCATION = 'backstage.io/source-location';
const MANAGED_BY_LOCATION = 'backstage.io/managed-by-location';
const MAIN_COLLECTIONS =
  'https://github.com/usebruno/bruno-backstage-plugin/tree/e2e-unit-tests/e2e-tests/collections';

function relations(entity: CatalogEntity, type: string) {
  return (entity.relations ?? [])
    .filter(relation => relation.type === type)
    .map(relation => relation.targetRef);
}

test.describe('Catalog ingestion', () => {
  test.describe('file descriptors', () => {
    test('reads the collection of a descriptor', async ({ backend }) => {
      const entity = await backend.waitForEntity(
        'qa-github-rest-api',
        hasDefinition,
      );

      expect(entity.metadata.title).toBe('E2E Bru Collection');
      expect(entity.metadata.description).toBe(
        'Bru collection for the Bruno Backstage E2E suite.',
      );
      expect(entity.spec.requestCount).toBe(2);
      expect(entity.metadata.annotations?.[ORIGIN]).toBe('file');
      expect(entity.metadata.annotations?.[SOURCE_LOCATION]).toContain(
        `url:${MAIN_COLLECTIONS}/bru-collection`,
      );
    });

    test('keeps the metadata authored in the descriptor', async ({
      backend,
    }) => {
      const entity = await backend.waitForEntity(
        'qa-authored-metadata',
        hasDefinition,
      );

      expect(entity.metadata).toMatchObject({
        title: 'QA Authored Metadata (title from descriptor)',
        description:
          'Description set in catalog-info.yaml, overriding the collection manifest.',
        version: '9.9.9',
        tags: ['payments', 'qa'],
        links: [{ url: 'https://docs.usebruno.com', title: 'Bruno Docs' }],
      });
    });

    test('requires spec.url in a file location', async ({ backend }) => {
      await expect
        .poll(
          async () =>
            (await backend.processingErrors('qa-file-missing-url')).join('\n'),
          { timeout: 60_000 },
        )
        .toContain(
          'spec.url is required when the entity is loaded from a file location',
        );
      expect(await backend.entity('qa-file-missing-url')).toBeUndefined();
    });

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
      { name: 'QA Invalid Name', error: '"metadata.name" is not valid' },
    ]) {
      test(`rejects ${name}`, async ({ backend }) => {
        await expect
          .poll(async () => (await backend.processingErrors(name)).join('\n'), {
            timeout: 60_000,
          })
          .toContain(error);
        expect(await backend.entity(name)).toBeUndefined();
      });
    }

    test('emits owner and partOf relations', async ({ backend }) => {
      const entity = await backend.waitForEntity(
        'qa-github-rest-api',
        hasDefinition,
      );
      expect(relations(entity, 'ownedBy')).toEqual(['group:default/guests']);
      expect(relations(entity, 'partOf')).toEqual([
        'api:default/github-rest-api',
      ]);

      const api = await backend.waitForEntity(
        'github-rest-api',
        e =>
          relations(e, 'hasPart').includes('bruno:default/qa-github-rest-api'),
        'api',
      );
      expect(relations(api, 'hasPart')).toContain(
        'bruno:default/qa-github-rest-api',
      );
    });

    test('ignores unparseable references', async ({ backend }) => {
      const unknownApi = await backend.waitForEntity(
        'qa-unknown-api-part-of',
        hasDefinition,
      );
      expect(relations(unknownApi, 'partOf')).toEqual([
        'api:default/does-not-exist',
      ]);

      const unparseableOwner = await backend.waitForEntity(
        'qa-unparseable-owner',
        hasDefinition,
      );
      expect(relations(unparseableOwner, 'ownedBy')).toEqual([]);
    });

    for (const name of ['qa-missing-path', 'qa-no-manifest-url']) {
      test(`ingests ${name} without collection metadata`, async ({
        backend,
      }) => {
        const entity = await backend.waitForEntity(name, isProcessed);

        expect(entity.metadata.title).toBeUndefined();
        expect(entity.spec.definition).toBeUndefined();
        expect(entity.metadata.annotations?.[OMITTED]).toBeUndefined();
      });
    }

    test('marks a broken manifest as failed', async ({ backend }) => {
      const entity = await backend.waitForEntity(
        'qa-file-broken-manifest',
        e => e.metadata.annotations?.[OMITTED] === 'error',
      );

      expect(entity.spec.definition).toBeUndefined();
    });

    test('overwrites an authored definition and request count', async ({
      backend,
    }) => {
      const entity = await backend.waitForEntity(
        'qa-authored-definition',
        e => e.spec.definition !== 'authored-definition',
      );

      expect(entity.spec.definition).toContain('opencollection:');
      expect(entity.spec.requestCount).toBe(2);
    });

    test('reads a URL that contains %20', async ({ backend }) => {
      const entity = await backend.waitForEntity(
        'qa-no-relations',
        hasDefinition,
      );

      expect(entity.spec.url).toContain('%20');
      expect(entity.spec.requestCount).toBe(2);
      expect(entity.relations).toEqual([]);
    });

    for (const name of ['qa-pinned-ref', 'qa-repo-root-ref']) {
      test(`reads the collection of ${name}`, async ({ backend }) => {
        const entity = await backend.waitForEntity(name, hasDefinition);

        expect(entity.spec.requestCount).toBeGreaterThan(0);
      });
    }

    test('keeps one of two descriptors that share a name', async ({
      backend,
    }) => {
      const urlByFile: Record<string, string> = {
        'valid.yaml': `${MAIN_COLLECTIONS}/bru-collection`,
        'invalid.yaml': `${MAIN_COLLECTIONS}/opencollection%20demo`,
      };
      const entity = await backend.waitForEntity('qa-duplicate', isProcessed);
      const file = String(entity.metadata.annotations?.[MANAGED_BY_LOCATION])
        .split('/')
        .pop() as string;

      expect(Object.keys(urlByFile)).toContain(file);
      expect(entity.spec.url).toBe(urlByFile[file]);
    });
  });

  test.describe('GitHub url location', () => {
    test('ingests the entities of a catalog-info.yaml on GitHub', async ({
      backend,
    }) => {
      const api = await backend.waitForEntity(
        'e2e-url-location-api',
        () => true,
        'api',
      );

      expect(api.metadata.annotations?.[MANAGED_BY_LOCATION]).toBe(
        `url:${URL_LOCATION_TARGET}`,
      );
    });

    test('derives the source location from the url location', async ({
      backend,
    }) => {
      const entity = await backend.waitForEntity(
        'e2e-url-location-collection',
        isProcessed,
      );

      expect(entity.metadata.annotations?.[SOURCE_LOCATION]).toContain(
        fixtureUrl('e2e-tests/catalog/github'),
      );
      expect(entity.metadata.annotations?.[ORIGIN]).toBe('descriptor');
      expect(relations(entity, 'partOf')).toEqual([
        'api:default/e2e-url-location-api',
      ]);
    });
  });

  test.describe('bruno.collections', () => {
    test('reads a bruno.json collection', async ({ backend }) => {
      const entity = await backend.waitForEntity(
        'e2e-bru-collection',
        hasDefinition,
      );

      expect(entity.metadata.title).toBe('E2E Bru Collection (config)');
      expect(entity.metadata.description).toBe(
        'Bru collection for the Bruno Backstage E2E suite.',
      );
      expect(entity.spec.definition).toContain('Requests against the');
      expect(entity.spec.requestCount).toBe(2);
      expect(entity.metadata.annotations?.[SOURCE_LOCATION]).toBe(
        `url:${collectionUrl('bru-collection')}/`,
      );
      expect(entity.metadata.annotations?.[ORIGIN]).toBe('config');
      expect(relations(entity, 'ownedBy')).toEqual(['group:default/guests']);
      expect(relations(entity, 'partOf').sort()).toEqual([
        'api:default/github-rest-api',
        'api:default/sarvam-ai',
      ]);
    });

    test('reads an OpenCollection collection', async ({ backend }) => {
      const entity = await backend.waitForEntity(
        'e2e-opencollection',
        hasDefinition,
      );

      expect(entity.metadata.title).toBe('E2E OpenCollection Demo');
      expect(entity.metadata.description).toBe(
        'OpenCollection fixture for the Bruno Backstage E2E suite.',
      );
      expect(entity.spec.requestCount).toBe(2);
      expect(entity.spec.definition).not.toMatch(/^docs:/m);
      expect(entity.metadata.annotations?.[ORIGIN]).toBe('config');
    });

    test('marks a broken manifest as failed', async ({ backend }) => {
      const entity = await backend.waitForEntity(
        'qa-broken-manifest',
        e => e.metadata.annotations?.[OMITTED] === 'error',
      );

      expect(entity.spec.definition).toBeUndefined();
    });

    test('leaves a folder without a manifest pending', async ({ backend }) => {
      const entity = await backend.waitForEntity('qa-no-manifest', isProcessed);

      expect(entity.spec.definition).toBeUndefined();
      expect(entity.metadata.annotations?.[OMITTED]).toBeUndefined();
      expect(entity.metadata.annotations?.[ORIGIN]).toBe('config');
    });
  });

  test('adds and removes UI collections promptly', async ({
    backend,
    uiCollection,
  }) => {
    const admin = backend.as('alice');
    const name = await uiCollection.create();
    const entity = await admin.waitForEntity(name, isProcessed);
    expect(entity.metadata.annotations?.[ORIGIN]).toBe('ui');

    await admin.deleteCollection(name);
    await admin.waitForEntityRemoval(name);
  });
});
