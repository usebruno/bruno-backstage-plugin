import {
  CatalogProcessor,
  CatalogProcessorCache,
  CatalogProcessorEmit,
  processingResult,
} from '@backstage/plugin-catalog-node';
import { JsonObject } from '@backstage/types';
import { LocationSpec } from '@backstage/plugin-catalog-common';
import { ScmIntegrations } from '@backstage/integration';
import { LoggerService } from '@backstage/backend-plugin-api';
import { InputError } from '@backstage/errors';
import {
  CompoundEntityRef,
  Entity,
  getCompoundEntityRef,
  parseEntityRef,
  RELATION_HAS_PART,
  RELATION_OWNED_BY,
  RELATION_OWNER_OF,
  RELATION_PART_OF,
  stringifyEntityRef,
} from '@backstage/catalog-model';
import { BRUNO_API_VERSION, brunoEntityValidator } from './BrunoEntitySchema';
import {
  BrunoOrigin,
  DEFINITION_OMITTED_ANNOTATION,
  ORIGIN_ANNOTATION,
  RUNTIME_PART_OF_ANNOTATION,
} from '@usebruno/backstage-plugin-bruno-common';
import {
  deriveOrigin,
  keep,
  readRuntimePartOf,
  sameAnnotations,
} from './utils';
import { RuntimeLinkReader } from './types';
import { BrunoManifestProbe, CachedCollection } from '../manifest/types';
import { isNotFound } from '../manifest/utils';
import { BrunoEntity } from '../types';
import { errorMessage } from '../utils/errors';

const SOURCE_LOCATION_ANNOTATION = 'backstage.io/source-location';
const CACHE_KEY = 'v1';

export interface BrunoKindProcessorOptions {
  logger: LoggerService;
  probe: BrunoManifestProbe;
  integrations: ScmIntegrations;
  runtimeLinks?: RuntimeLinkReader;
}

export class BrunoKindProcessor implements CatalogProcessor {
  private readonly lastKnownRefs = new Map<string, string[]>();
  private degraded = false;

  constructor(private readonly options: BrunoKindProcessorOptions) {}

  getProcessorName() {
    return 'BrunoKindProcessor';
  }

  async validateEntityKind(entity: Entity) {
    return brunoEntityValidator(entity) !== false;
  }

  async preProcessEntity(
    entity: Entity,
    location: LocationSpec,
    _emit: CatalogProcessorEmit,
    _originLocation: LocationSpec,
    cache: CatalogProcessorCache,
  ): Promise<Entity> {
    if (entity.kind !== 'Bruno' || entity.apiVersion !== BRUNO_API_VERSION) {
      return entity;
    }

    const url = this.resolveCollectionUrl(entity as BrunoEntity, location);
    if (!url) {
      return entity;
    }

    const origin = deriveOrigin(entity, location);
    const runtimeRefs = await this.runtimeRefsFor(stringifyEntityRef(entity));
    const cached = (await cache.get<JsonObject>(CACHE_KEY)) as
      | CachedCollection
      | undefined;
    let collection: CachedCollection;
    try {
      collection = await this.options.probe.readCollection(url, cached);
    } catch (e) {
      if (!cached || isNotFound(e)) {
        this.options.logger.error(
          `Bruno collection ${stringifyEntityRef(
            entity,
          )}: could not read ${url}: ${errorMessage(e)}`,
        );
        return this.withDerivedAnnotations(entity, url, origin, runtimeRefs);
      }
      this.options.logger.warn(
        `Bruno collection ${stringifyEntityRef(
          entity,
        )}: could not read ${url}, keeping the last read: ${errorMessage(e)}`,
      );
      collection = cached;
    }
    await cache.set(CACHE_KEY, collection as unknown as JsonObject);

    const manifest = collection.snapshot;
    if (!manifest) {
      this.options.logger.error(
        `Bruno collection ${stringifyEntityRef(entity)}: no bruno.json or ` +
          `opencollection.yml found at ${url}; entity ingested without ` +
          `collection metadata.`,
      );
      return this.withDerivedAnnotations(entity, url, origin, runtimeRefs);
    }

    const spec = (entity as BrunoEntity).spec;
    const definition = manifest.definition;
    const omitted = manifest.definitionOmitted;
    const requestCount = manifest.requestCount;

    const meta = entity.metadata as Entity['metadata'] & { version?: string };
    const title = keep(meta.title) ?? manifest.title;
    const description = keep(meta.description) ?? manifest.description;
    const version = keep(meta.version) ?? manifest.version;

    const annotations = meta.annotations ?? {};

    const existingSourceLocation = annotations[SOURCE_LOCATION_ANNOTATION];
    const sourceLocation =
      existingSourceLocation ?? `url:${this.options.probe.normalize(url)}/`;

    const nextAnnotations: Record<string, string> = {
      ...annotations,
      [SOURCE_LOCATION_ANNOTATION]: sourceLocation,
      [ORIGIN_ANNOTATION]: origin,
    };

    if (omitted) {
      nextAnnotations[DEFINITION_OMITTED_ANNOTATION] = omitted;
    } else {
      delete nextAnnotations[DEFINITION_OMITTED_ANNOTATION];
    }
    if (runtimeRefs.length > 0) {
      nextAnnotations[RUNTIME_PART_OF_ANNOTATION] = runtimeRefs.join(',');
    } else {
      delete nextAnnotations[RUNTIME_PART_OF_ANNOTATION];
    }

    if (
      title === meta.title &&
      description === meta.description &&
      version === meta.version &&
      sourceLocation === existingSourceLocation &&
      definition === spec.definition &&
      requestCount === spec.requestCount &&
      sameAnnotations(annotations, nextAnnotations)
    ) {
      return entity;
    }

    return {
      ...entity,
      metadata: {
        ...entity.metadata,
        ...(title && { title }),
        ...(description && { description }),
        ...(version && { version }),
        annotations: nextAnnotations,
      },
      spec: {
        ...spec,
        url,
        ...(definition !== undefined && { definition }),
        ...(requestCount !== undefined && { requestCount }),
      },
    };
  }

  async postProcessEntity(
    entity: Entity,
    _location: LocationSpec,
    emit: CatalogProcessorEmit,
  ): Promise<Entity> {
    if (entity.apiVersion !== BRUNO_API_VERSION || entity.kind !== 'Bruno') {
      return entity;
    }

    const self = getCompoundEntityRef(entity);
    const spec = (entity as BrunoEntity).spec;

    if (spec.owner) {
      let owner: CompoundEntityRef | undefined;
      try {
        owner = parseEntityRef(spec.owner, {
          defaultKind: 'Group',
          defaultNamespace: self.namespace,
        });
      } catch (e) {
        this.options.logger.warn(
          `Bruno collection ${stringifyEntityRef(entity)}: ignoring ` +
            `unparseable spec.owner "${spec.owner}": ${errorMessage(e)}`,
        );
      }

      if (owner) {
        emit(
          processingResult.relation({
            source: self,
            type: RELATION_OWNED_BY,
            target: owner,
          }),
        );
        emit(
          processingResult.relation({
            source: owner,
            type: RELATION_OWNER_OF,
            target: self,
          }),
        );
      }
    }

    const linkedRefs = new Set([
      ...(spec.partOf ?? []),
      ...readRuntimePartOf(entity),
    ]);
    for (const ref of linkedRefs) {
      let target: CompoundEntityRef;
      try {
        target = parseEntityRef(ref, {
          defaultKind: 'API',
          defaultNamespace: self.namespace,
        });
      } catch (e) {
        this.options.logger.warn(
          `Bruno collection ${stringifyEntityRef(entity)}: ignoring ` +
            `unparseable spec.partOf entry "${ref}": ${errorMessage(e)}`,
        );
        continue;
      }
      emit(
        processingResult.relation({
          source: self,
          type: RELATION_PART_OF,
          target,
        }),
      );
      emit(
        processingResult.relation({
          source: target,
          type: RELATION_HAS_PART,
          target: self,
        }),
      );
    }

    return entity;
  }

  private async runtimeRefsFor(entityRef: string): Promise<string[]> {
    if (!this.options.runtimeLinks) {
      return [];
    }

    try {
      const refs = await this.options.runtimeLinks.refsFor(entityRef);
      this.lastKnownRefs.set(entityRef, refs);
      if (this.degraded) {
        this.degraded = false;
        this.options.logger.info(
          'Runtime Bruno links are readable again; relations are being ' +
            'emitted from the current link table.',
        );
      }
      return refs;
    } catch (error) {
      if (!this.degraded) {
        this.degraded = true;
        this.options.logger.warn(
          'Could not read the runtime Bruno links; each collection keeps the ' +
            'links last read for it in this process, and collections not read ' +
            'yet carry only the links their descriptors declare.',
          error instanceof Error ? error : new Error(String(error)),
        );
      }
      return this.lastKnownRefs.get(entityRef) ?? [];
    }
  }

  private resolveCollectionUrl(
    entity: BrunoEntity,
    location: LocationSpec,
  ): string | undefined {
    if (entity.spec?.url) {
      return entity.spec.url;
    }
    if (location.type === 'file') {
      throw new InputError(
        `Bruno collection ${stringifyEntityRef(entity)}: spec.url is ` +
          `required when the entity is loaded from a file location ` +
          `(${location.target}).`,
      );
    }
    if (location.type === 'url') {
      return this.options.integrations.resolveUrl({
        url: './',
        base: location.target,
      });
    }
    return undefined;
  }

  private withDerivedAnnotations(
    entity: Entity,
    url: string,
    origin: BrunoOrigin,
    runtimeRefs: string[],
  ): Entity {
    const annotations = entity.metadata.annotations ?? {};

    let sourceLocation: string | undefined =
      annotations[SOURCE_LOCATION_ANNOTATION];
    if (!sourceLocation) {
      try {
        sourceLocation = `url:${this.options.probe.normalize(url)}/`;
      } catch {
        sourceLocation = undefined;
      }
    }

    const runtimeValue =
      runtimeRefs.length > 0 ? runtimeRefs.join(',') : undefined;

    if (
      annotations[ORIGIN_ANNOTATION] === origin &&
      sourceLocation === annotations[SOURCE_LOCATION_ANNOTATION] &&
      runtimeValue === annotations[RUNTIME_PART_OF_ANNOTATION]
    ) {
      return entity;
    }

    const nextAnnotations: Record<string, string> = {
      ...annotations,
      ...(sourceLocation && {
        [SOURCE_LOCATION_ANNOTATION]: sourceLocation,
      }),
      [ORIGIN_ANNOTATION]: origin,
    };
    if (runtimeValue) {
      nextAnnotations[RUNTIME_PART_OF_ANNOTATION] = runtimeValue;
    } else {
      delete nextAnnotations[RUNTIME_PART_OF_ANNOTATION];
    }

    return {
      ...entity,
      metadata: {
        ...entity.metadata,
        annotations: nextAnnotations,
      },
    };
  }
}
