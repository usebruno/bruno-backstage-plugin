import { ConfigReader } from '@backstage/config';
import { ScmIntegrations } from '@backstage/integration';
import { mockServices } from '@backstage/backend-test-utils';
import { InputError } from '@backstage/errors';
import { Entity } from '@backstage/catalog-model';
import { LocationSpec } from '@backstage/plugin-catalog-common';
import {
  CatalogProcessorCache,
  CatalogProcessorResult,
} from '@backstage/plugin-catalog-node';
import { JsonValue } from '@backstage/types';
import { NotFoundError } from '@backstage/errors';
import { BrunoKindProcessor } from './BrunoKindProcessor';
import { BRUNO_API_VERSION } from './BrunoEntitySchema';
import {
  DEFINITION_OMITTED_ANNOTATION,
  ORIGIN_ANNOTATION,
  RUNTIME_PART_OF_ANNOTATION,
} from '@usebruno/backstage-plugin-bruno-common';
import {
  BrunoManifestProbe,
  CachedCollection,
  CollectionSnapshot,
} from '../manifest/types';

const URL = 'https://github.com/acme/apis/tree/main/collections/payments';
const SOURCE_LOCATION = 'backstage.io/source-location';

const urlLocation: LocationSpec = {
  type: 'url',
  target:
    'https://github.com/acme/apis/blob/main/collections/pay/catalog-info.yaml',
};
const fileLocation: LocationSpec = {
  type: 'file',
  target: '/srv/catalog/catalog-info.yaml',
};

const snapshot: CollectionSnapshot = {
  format: 'bru',
  manifestPath: 'bruno.json',
  rootPrefix: '',
  name: 'payments',
  title: 'Payments',
  version: '1.0.0',
  description: 'Payments API',
};

let probe: jest.Mocked<BrunoManifestProbe>;
let cache: jest.Mocked<CatalogProcessorCache>;
let logger: ReturnType<typeof mockServices.logger.mock>;
let processor: BrunoKindProcessor;

function collection(
  overrides: {
    metadata?: Partial<Entity['metadata']> & { version?: string };
    spec?: Record<string, unknown>;
  } = {},
): Entity {
  return {
    apiVersion: BRUNO_API_VERSION,
    kind: 'Bruno',
    metadata: { name: 'payments', ...overrides.metadata },
    spec: { type: 'collection', url: URL, ...overrides.spec },
  };
}

function enriched(): Entity {
  return collection({
    metadata: {
      title: 'Payments',
      description: 'Payments API',
      version: '1.0.0',
      annotations: {
        [SOURCE_LOCATION]: `url:${URL}/`,
        [ORIGIN_ANNOTATION]: 'descriptor',
      },
    },
  });
}

function read(value: CollectionSnapshot | null): CachedCollection {
  return {
    url: URL,
    identity: { httpEtag: '"a"', commit: 'a' },
    treeEtag: 'sha1',
    snapshot: value,
  };
}

function memoryCache(
  initial?: CachedCollection,
): jest.Mocked<CatalogProcessorCache> {
  const state = new Map<string, JsonValue>();
  if (initial) {
    state.set('v1', initial as unknown as JsonValue);
  }
  return {
    get: jest.fn(async (key: string) => state.get(key)),
    set: jest.fn(async (key: string, value: JsonValue) => {
      state.set(key, value);
    }),
  } as unknown as jest.Mocked<CatalogProcessorCache>;
}

function preProcess(entity: Entity, location: LocationSpec) {
  return processor.preProcessEntity(
    entity,
    location,
    jest.fn(),
    location,
    cache,
  );
}

async function relationsOf(entity: Entity) {
  const emitted: CatalogProcessorResult[] = [];
  const result = await processor.postProcessEntity(entity, urlLocation, r =>
    emitted.push(r),
  );
  return { result, emitted };
}

beforeEach(() => {
  probe = {
    probe: jest.fn(),
    readCollection: jest.fn(async () => read(snapshot)),
    evict: jest.fn(),
    normalize: jest.fn((url: string) => url.replace(/\/+$/, '')),
  } as unknown as jest.Mocked<BrunoManifestProbe>;
  logger = mockServices.logger.mock();
  cache = memoryCache();
  processor = new BrunoKindProcessor({
    logger,
    probe,
    integrations: ScmIntegrations.fromConfig(new ConfigReader({})),
  });
});

describe('BrunoKindProcessor', () => {
  it('has a name', () => {
    expect(processor.getProcessorName()).toBe('BrunoKindProcessor');
  });

  describe('validateEntityKind', () => {
    it('accepts a Bruno entity without spec.url', async () => {
      const entity = collection();
      delete (entity.spec as Record<string, unknown>).url;
      await expect(processor.validateEntityKind(entity)).resolves.toBe(true);
    });

    it('declines other kinds', async () => {
      await expect(
        processor.validateEntityKind({
          apiVersion: 'backstage.io/v1alpha1',
          kind: 'Component',
          metadata: { name: 'x' },
          spec: {},
        }),
      ).resolves.toBe(false);
    });

    it('throws on a malformed Bruno entity', async () => {
      await expect(
        processor.validateEntityKind(collection({ spec: { type: '' } })),
      ).rejects.toThrow();
    });
  });

  describe('preProcessEntity', () => {
    it.each([
      ['another kind', { kind: 'Component' }],
      ['another apiVersion', { apiVersion: 'backstage.io/v1alpha1' }],
    ])('ignores %s', async (_label, patch) => {
      const entity = { ...collection(), ...patch };
      await expect(preProcess(entity, urlLocation)).resolves.toBe(entity);
      expect(probe.readCollection).not.toHaveBeenCalled();
    });

    it('probes spec.url with the definition build enabled', async () => {
      await preProcess(collection(), urlLocation);
      expect(probe.readCollection).toHaveBeenCalledWith(URL, undefined);
    });

    it('falls back to the folder of a url location', async () => {
      const entity = collection();
      delete (entity.spec as Record<string, unknown>).url;

      await preProcess(entity, urlLocation);
      expect(probe.readCollection).toHaveBeenCalledWith(
        'https://github.com/acme/apis/tree/main/collections/pay/',
        undefined,
      );
    });

    it('requires spec.url for a file location', async () => {
      const entity = collection();
      delete (entity.spec as Record<string, unknown>).url;

      await expect(preProcess(entity, fileLocation)).rejects.toThrow(
        InputError,
      );
      await expect(preProcess(entity, fileLocation)).rejects.toThrow(
        'bruno:default/payments: spec.url is required when the entity is ' +
          'loaded from a file location (/srv/catalog/catalog-info.yaml).',
      );
      expect(probe.readCollection).not.toHaveBeenCalled();
    });

    it('accepts spec.url for a file location', async () => {
      const result = await preProcess(collection(), fileLocation);
      expect(result.metadata.annotations?.[ORIGIN_ANNOTATION]).toBe('file');
    });

    it('leaves the entity alone without a url for other locations', async () => {
      const entity = collection();
      delete (entity.spec as Record<string, unknown>).url;

      await expect(
        preProcess(entity, { type: 'other', target: 'x' }),
      ).resolves.toBe(entity);
      expect(probe.readCollection).not.toHaveBeenCalled();
    });

    it('fills metadata and annotations from the manifest', async () => {
      await expect(preProcess(collection(), urlLocation)).resolves.toEqual(
        enriched(),
      );
    });

    it('keeps authored metadata over the manifest', async () => {
      const result = await preProcess(
        collection({
          metadata: {
            title: 'Authored',
            description: 'Authored description',
            version: '9',
            annotations: { [SOURCE_LOCATION]: 'url:https://elsewhere/' },
          },
        }),
        urlLocation,
      );
      expect(result.metadata).toMatchObject({
        title: 'Authored',
        description: 'Authored description',
        version: '9',
        annotations: { [SOURCE_LOCATION]: 'url:https://elsewhere/' },
      });
    });

    it('treats blank authored metadata as absent', async () => {
      const result = await preProcess(
        collection({ metadata: { title: '  ', description: '' } }),
        urlLocation,
      );
      expect(result.metadata).toMatchObject({
        title: 'Payments',
        description: 'Payments API',
      });
    });

    it('omits metadata that neither side provides', async () => {
      probe.readCollection.mockResolvedValue(
        read({
          format: 'bru',
          manifestPath: 'bruno.json',
          rootPrefix: '',
        }),
      );
      const result = await preProcess(collection(), urlLocation);
      expect(result.metadata).not.toHaveProperty('title');
      expect(result.metadata).not.toHaveProperty('description');
      expect(result.metadata).not.toHaveProperty('version');
    });

    it('returns the same entity when nothing changes', async () => {
      const entity = enriched();
      await expect(preProcess(entity, urlLocation)).resolves.toBe(entity);
    });

    it('writes the definition and request count when present', async () => {
      probe.readCollection.mockResolvedValue(
        read({
          ...snapshot,
          definition: 'opencollection: 1.0.0\n',
          requestCount: 4,
        }),
      );
      const result = await preProcess(enriched(), urlLocation);
      expect(result.spec).toMatchObject({
        definition: 'opencollection: 1.0.0\n',
        requestCount: 4,
      });
    });

    it('keeps an existing definition when none was generated', async () => {
      const result = await preProcess(
        collection({ spec: { definition: 'old', requestCount: 2 } }),
        urlLocation,
      );
      expect(result.spec).toMatchObject({ definition: 'old', requestCount: 2 });
    });

    it('stamps why a definition was omitted', async () => {
      probe.readCollection.mockResolvedValue(
        read({
          ...snapshot,
          definitionOmitted: 'error',
        }),
      );
      const result = await preProcess(enriched(), urlLocation);
      expect(result.metadata.annotations).toMatchObject({
        [DEFINITION_OMITTED_ANNOTATION]: 'error',
      });
    });

    it('clears the omission annotation once a definition is generated', async () => {
      const entity = enriched();
      entity.metadata.annotations = {
        ...entity.metadata.annotations,
        [DEFINITION_OMITTED_ANNOTATION]: 'error',
      };
      const result = await preProcess(entity, urlLocation);
      expect(result.metadata.annotations).not.toHaveProperty(
        DEFINITION_OMITTED_ANNOTATION,
      );
    });

    it('keeps a declared origin', async () => {
      const result = await preProcess(
        collection({
          metadata: { annotations: { [ORIGIN_ANNOTATION]: 'ui' } },
        }),
        urlLocation,
      );
      expect(result.metadata.annotations?.[ORIGIN_ANNOTATION]).toBe('ui');
    });

    describe('processor cache', () => {
      it('passes the cached read to the probe and stores the new one', async () => {
        const previous = read(snapshot);
        cache = memoryCache(previous);
        const next = { ...read(snapshot), treeEtag: 'sha2' };
        probe.readCollection.mockResolvedValue(next);

        await preProcess(collection(), urlLocation);
        expect(probe.readCollection).toHaveBeenCalledWith(URL, previous);
        expect(cache.set).toHaveBeenCalledWith('v1', next);
      });

      it('keeps the last read when the probe fails', async () => {
        const previous = read({ ...snapshot, title: 'Cached' });
        cache = memoryCache(previous);
        probe.readCollection.mockRejectedValue(new Error('github down'));

        const result = await preProcess(collection(), urlLocation);
        expect(result.metadata.title).toBe('Cached');
        expect(cache.set).toHaveBeenCalledWith('v1', previous);
        expect(logger.warn).toHaveBeenCalledWith(
          expect.stringMatching(/keeping the last read: github down$/),
        );
      });

      it('drops the last read when the collection is gone', async () => {
        cache = memoryCache(read(snapshot));
        probe.readCollection.mockRejectedValue(new NotFoundError('gone'));

        const result = await preProcess(collection(), urlLocation);
        expect(result.metadata).not.toHaveProperty('title');
        expect(cache.set).not.toHaveBeenCalled();
      });
    });

    describe('degraded', () => {
      it('stamps derived annotations when the probe fails', async () => {
        probe.readCollection.mockRejectedValue(new Error('403 from the host'));
        const result = await preProcess(collection(), urlLocation);
        expect(result.metadata.annotations).toEqual({
          [SOURCE_LOCATION]: `url:${URL}/`,
          [ORIGIN_ANNOTATION]: 'descriptor',
        });
        expect(result.metadata).not.toHaveProperty('title');
        expect(logger.error).toHaveBeenCalledWith(
          `Bruno collection bruno:default/payments: could not read ${URL}: 403 from the host`,
        );
      });

      it('logs non-Error probe failures', async () => {
        probe.readCollection.mockRejectedValue('boom');
        await preProcess(collection(), urlLocation);
        expect(logger.error).toHaveBeenCalledWith(
          expect.stringMatching(/: boom$/),
        );
      });

      it('stamps derived annotations when there is no manifest', async () => {
        probe.readCollection.mockResolvedValue(read(null));
        const result = await preProcess(collection(), urlLocation);
        expect(result.metadata.annotations).toEqual({
          [SOURCE_LOCATION]: `url:${URL}/`,
          [ORIGIN_ANNOTATION]: 'descriptor',
        });
        expect(logger.error).toHaveBeenCalledWith(
          `Bruno collection bruno:default/payments: no bruno.json or ` +
            `opencollection.yml found at ${URL}; entity ingested without ` +
            `collection metadata.`,
        );
      });

      it('returns the same entity when the annotations are already set', async () => {
        probe.readCollection.mockResolvedValue(read(null));
        const entity = collection({
          metadata: {
            annotations: {
              [SOURCE_LOCATION]: 'url:https://elsewhere/',
              [ORIGIN_ANNOTATION]: 'descriptor',
            },
          },
        });
        await expect(preProcess(entity, urlLocation)).resolves.toBe(entity);
      });

      it('still stamps the origin when the url cannot be normalized', async () => {
        probe.readCollection.mockResolvedValue(read(null));
        probe.normalize.mockImplementation(() => {
          throw new Error('bad url');
        });
        const result = await preProcess(collection(), urlLocation);
        expect(result.metadata.annotations).toEqual({
          [ORIGIN_ANNOTATION]: 'descriptor',
        });
      });

      it('returns the same entity when only an unnormalizable url is missing', async () => {
        probe.readCollection.mockResolvedValue(read(null));
        probe.normalize.mockImplementation(() => {
          throw new Error('bad url');
        });
        const entity = collection({
          metadata: { annotations: { [ORIGIN_ANNOTATION]: 'descriptor' } },
        });
        await expect(preProcess(entity, urlLocation)).resolves.toBe(entity);
      });
    });
  });

  describe('postProcessEntity', () => {
    it('ignores other kinds', async () => {
      const entity = { ...collection(), kind: 'Component' };
      const { result, emitted } = await relationsOf(entity);
      expect(result).toBe(entity);
      expect(emitted).toEqual([]);
    });

    it('ignores other apiVersions', async () => {
      const { emitted } = await relationsOf({
        ...collection(),
        apiVersion: 'backstage.io/v1alpha1',
      });
      expect(emitted).toEqual([]);
    });

    it('emits nothing without an owner or partOf', async () => {
      const entity = collection();
      const { result, emitted } = await relationsOf(entity);
      expect(result).toBe(entity);
      expect(emitted).toEqual([]);
    });

    it('emits ownership relations in both directions', async () => {
      const { emitted } = await relationsOf(
        collection({ spec: { owner: 'platform' } }),
      );
      const self = { kind: 'Bruno', namespace: 'default', name: 'payments' };
      const owner = { kind: 'Group', namespace: 'default', name: 'platform' };
      expect(emitted).toEqual([
        {
          type: 'relation',
          relation: { source: self, type: 'ownedBy', target: owner },
        },
        {
          type: 'relation',
          relation: { source: owner, type: 'ownerOf', target: self },
        },
      ]);
    });

    it('skips an unparseable owner', async () => {
      const { emitted } = await relationsOf(
        collection({ spec: { owner: 'group:default/' } }),
      );
      expect(emitted).toEqual([]);
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'ignoring unparseable spec.owner "group:default/"',
        ),
      );
    });

    it('emits partOf relations and skips unparseable entries', async () => {
      const { emitted } = await relationsOf(
        collection({
          spec: { partOf: ['payments-api', 'api:default/', 'api:ops/x'] },
        }),
      );
      const self = { kind: 'Bruno', namespace: 'default', name: 'payments' };
      const api = { kind: 'API', namespace: 'default', name: 'payments-api' };
      const ops = { kind: 'api', namespace: 'ops', name: 'x' };
      expect(emitted).toEqual([
        {
          type: 'relation',
          relation: { source: self, type: 'partOf', target: api },
        },
        {
          type: 'relation',
          relation: { source: api, type: 'hasPart', target: self },
        },
        {
          type: 'relation',
          relation: { source: self, type: 'partOf', target: ops },
        },
        {
          type: 'relation',
          relation: { source: ops, type: 'hasPart', target: self },
        },
      ]);
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'ignoring unparseable spec.partOf entry "api:default/"',
        ),
      );
    });
  });

  describe('runtime links', () => {
    const SELF = 'bruno:default/payments';
    let refsFor: jest.Mock<Promise<string[]>, [string]>;

    beforeEach(() => {
      refsFor = jest.fn();
      processor = new BrunoKindProcessor({
        logger,
        probe,
        integrations: ScmIntegrations.fromConfig(new ConfigReader({})),
        runtimeLinks: { refsFor },
      });
    });

    function linked(...apiRefs: string[]) {
      refsFor.mockResolvedValue(apiRefs);
    }

    it('stamps the links read for this collection', async () => {
      linked('api:default/a', 'api:default/b');
      const result = await preProcess(collection(), urlLocation);
      expect(refsFor).toHaveBeenCalledWith(SELF);
      expect(result.metadata.annotations?.[RUNTIME_PART_OF_ANNOTATION]).toBe(
        'api:default/a,api:default/b',
      );
    });

    it('removes a stale annotation when the links are gone', async () => {
      linked();
      const entity = enriched();
      entity.metadata.annotations![RUNTIME_PART_OF_ANNOTATION] =
        'api:default/a';
      const result = await preProcess(entity, urlLocation);
      expect(result).not.toBe(entity);
      expect(result.metadata.annotations).not.toHaveProperty(
        RUNTIME_PART_OF_ANNOTATION,
      );
    });

    it('returns the same entity when the links are unchanged', async () => {
      linked('api:default/a');
      const entity = enriched();
      entity.metadata.annotations![RUNTIME_PART_OF_ANNOTATION] =
        'api:default/a';
      await expect(preProcess(entity, urlLocation)).resolves.toBe(entity);
    });

    describe('when the probe degrades', () => {
      beforeEach(() => {
        probe.readCollection.mockResolvedValue(read(null));
      });

      it('still stamps the links', async () => {
        linked('api:default/a');
        const result = await preProcess(collection(), urlLocation);
        expect(result.metadata.annotations).toEqual({
          [SOURCE_LOCATION]: `url:${URL}/`,
          [ORIGIN_ANNOTATION]: 'descriptor',
          [RUNTIME_PART_OF_ANNOTATION]: 'api:default/a',
        });
      });

      it('returns the same entity when the links are already stamped', async () => {
        linked('api:default/a');
        const entity = enriched();
        entity.metadata.annotations![RUNTIME_PART_OF_ANNOTATION] =
          'api:default/a';
        await expect(preProcess(entity, urlLocation)).resolves.toBe(entity);
      });

      it('removes a stale annotation', async () => {
        linked();
        const entity = enriched();
        entity.metadata.annotations![RUNTIME_PART_OF_ANNOTATION] =
          'api:default/a';
        const result = await preProcess(entity, urlLocation);
        expect(result.metadata.annotations).toEqual({
          [SOURCE_LOCATION]: `url:${URL}/`,
          [ORIGIN_ANNOTATION]: 'descriptor',
        });
      });
    });

    describe('when the links cannot be read', () => {
      it('carries no runtime links and warns once without a cache', async () => {
        refsFor.mockRejectedValue(new Error('down'));
        const first = await preProcess(collection(), urlLocation);
        await preProcess(collection(), urlLocation);
        expect(first.metadata.annotations).not.toHaveProperty(
          RUNTIME_PART_OF_ANNOTATION,
        );
        expect(logger.warn).toHaveBeenCalledTimes(1);
        expect(logger.warn).toHaveBeenCalledWith(
          expect.stringContaining('Could not read the runtime Bruno links'),
          expect.objectContaining({ message: 'down' }),
        );
      });

      it('falls back to the last links read for the collection and logs the recovery', async () => {
        refsFor
          .mockResolvedValueOnce(['api:default/a'])
          .mockRejectedValueOnce('down')
          .mockResolvedValueOnce([]);

        await preProcess(collection(), urlLocation);
        const degraded = await preProcess(collection(), urlLocation);
        expect(
          degraded.metadata.annotations?.[RUNTIME_PART_OF_ANNOTATION],
        ).toBe('api:default/a');
        expect(logger.warn).toHaveBeenCalledWith(
          expect.any(String),
          expect.objectContaining({ message: 'down' }),
        );

        const recovered = await preProcess(collection(), urlLocation);
        expect(recovered.metadata.annotations).not.toHaveProperty(
          RUNTIME_PART_OF_ANNOTATION,
        );
        expect(logger.info).toHaveBeenCalledWith(
          'Runtime Bruno links are readable again; relations are being ' +
            'emitted from the current link table.',
        );
      });
    });

    it('emits relations for runtime links alongside spec.partOf', async () => {
      const entity = collection({ spec: { partOf: ['api:default/a'] } });
      entity.metadata.annotations = {
        [RUNTIME_PART_OF_ANNOTATION]: 'api:default/a,api:default/b',
      };
      const { emitted } = await relationsOf(entity);
      const self = { kind: 'Bruno', namespace: 'default', name: 'payments' };
      const targets = emitted
        .filter(r => r.type === 'relation' && r.relation.type === 'partOf')
        .map(r => (r.type === 'relation' ? r.relation.target : undefined));
      expect(targets).toEqual([
        { kind: 'api', namespace: 'default', name: 'a' },
        { kind: 'api', namespace: 'default', name: 'b' },
      ]);
      expect(emitted).toContainEqual({
        type: 'relation',
        relation: {
          source: { kind: 'api', namespace: 'default', name: 'b' },
          type: 'hasPart',
          target: self,
        },
      });
    });
  });
});
