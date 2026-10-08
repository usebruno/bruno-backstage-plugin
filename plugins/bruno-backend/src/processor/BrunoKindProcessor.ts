import {
  CatalogProcessor,
  CatalogProcessorEmit,
  processingResult,
} from '@backstage/plugin-catalog-node';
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
  DEFINITION_BYTES_ANNOTATION,
  DEFINITION_OMITTED_ANNOTATION,
  deriveOrigin,
  keep,
  ORIGIN_ANNOTATION,
  sameAnnotations,
} from './utils';
import { BrunoManifestProbe, CollectionSnapshot } from '../manifest/types';
import { BrunoEntity } from '../types';
import { errorMessage } from '../utils/errors';

const SOURCE_LOCATION_ANNOTATION = 'backstage.io/source-location';

export class BrunoKindProcessor implements CatalogProcessor {
  private logger: LoggerService;
  private probe: BrunoManifestProbe;
  private integrations: ScmIntegrations;

  constructor(
    logger: LoggerService,
    probe: BrunoManifestProbe,
    integrations: ScmIntegrations,
  ) {
    this.logger = logger;
    this.probe = probe;
    this.integrations = integrations;
  }

  getProcessorName() {
    return 'BrunoKindProcessor';
  }

  async validateEntityKind(entity: Entity) {
    return brunoEntityValidator(entity) !== false;
  }

  async preProcessEntity(
    entity: Entity,
    location: LocationSpec,
  ): Promise<Entity> {
    if (entity.kind !== 'Bruno' || entity.apiVersion !== BRUNO_API_VERSION) {
      return entity;
    }

    const url = this.resolveCollectionUrl(entity as BrunoEntity, location);
    if (!url) {
      return entity;
    }

    const origin = deriveOrigin(entity, location);
    let manifest: CollectionSnapshot | null;
    try {
      manifest = await this.probe.probe(url, true);
    } catch (e) {
      this.logger.error(
        `Bruno collection ${stringifyEntityRef(
          entity,
        )}: could not read ${url}: ${errorMessage(e)}`,
      );
      return this.withDerivedAnnotations(entity, url, origin);
    }
    if (!manifest) {
      this.logger.error(
        `Bruno collection ${stringifyEntityRef(entity)}: no bruno.json or ` +
          `opencollection.yml found at ${url}; entity ingested without ` +
          `collection metadata.`,
      );
      return this.withDerivedAnnotations(entity, url, origin);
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
      existingSourceLocation ?? `url:${this.probe.normalize(url)}/`;

    const nextAnnotations: Record<string, string> = {
      ...annotations,
      [SOURCE_LOCATION_ANNOTATION]: sourceLocation,
      [ORIGIN_ANNOTATION]: origin,
    };

    if (omitted) {
      nextAnnotations[DEFINITION_OMITTED_ANNOTATION] = omitted;
      nextAnnotations[DEFINITION_BYTES_ANNOTATION] = String(
        manifest.definitionBytes,
      );
    } else {
      delete nextAnnotations[DEFINITION_OMITTED_ANNOTATION];
      delete nextAnnotations[DEFINITION_BYTES_ANNOTATION];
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
        this.logger.warn(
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

    for (const ref of spec.partOf ?? []) {
      let target: CompoundEntityRef;
      try {
        target = parseEntityRef(ref, {
          defaultKind: 'API',
          defaultNamespace: self.namespace,
        });
      } catch (e) {
        this.logger.warn(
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
      return this.integrations.resolveUrl({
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
  ): Entity {
    const annotations = entity.metadata.annotations ?? {};

    let sourceLocation: string | undefined =
      annotations[SOURCE_LOCATION_ANNOTATION];
    if (!sourceLocation) {
      try {
        sourceLocation = `url:${this.probe.normalize(url)}/`;
      } catch {
        sourceLocation = undefined;
      }
    }

    if (
      annotations[ORIGIN_ANNOTATION] === origin &&
      sourceLocation === annotations[SOURCE_LOCATION_ANNOTATION]
    ) {
      return entity;
    }

    return {
      ...entity,
      metadata: {
        ...entity.metadata,
        annotations: {
          ...annotations,
          ...(sourceLocation && {
            [SOURCE_LOCATION_ANNOTATION]: sourceLocation,
          }),
          [ORIGIN_ANNOTATION]: origin,
        },
      },
    };
  }
}
