import {
  CatalogProcessor,
  CatalogProcessorEmit,
  processingResult,
} from '@backstage/plugin-catalog-node';
import { LocationSpec } from '@backstage/plugin-catalog-common';
import { ScmIntegrations } from '@backstage/integration';
import { LoggerService } from '@backstage/backend-plugin-api';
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
import { BrunoManifestProbe } from '../manifest/manifestProbe';
import { BRUNO_API_VERSION, brunoEntityValidator } from './BrunoEntitySchema';
import {
  BrunoOrigin,
  DEFINITION_BYTES_ANNOTATION,
  DEFINITION_OMITTED_ANNOTATION,
  deriveOrigin,
  ORIGIN_ANNOTATION,
} from './utils';
import { CollectionSnapshot } from '../manifest/types';
import { BrunoEntity } from '../types';
import { keep, sameAnnotations } from '../manifest/utils';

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

  async preProcessEntity?(
    entity: Entity,
    location: LocationSpec,
  ): Promise<Entity> {
    if (entity.kind !== 'Bruno' || entity.apiVersion !== BRUNO_API_VERSION) {
      return entity;
    }
    const url =
      (entity as BrunoEntity).spec?.url ??
      (location.type === 'url'
        ? this.integrations.resolveUrl({ url: './', base: location.target })
        : undefined);
    if (!url) {
      return entity;
    }

    const origin = deriveOrigin(entity, location);
    // TODO: Remove `null`
    let manifest: CollectionSnapshot | null | undefined;
    try {
      manifest = await this.probe.probe(url);
    } catch (e) {
      this.logger.error(
        `Bruno collection ${stringifyEntityRef(
          entity,
        )}: could not read ${url}: ${String((e as Error)?.message ?? e)}`,
      );
      return this.withDerivedAnnotations(entity, url, origin);
    }
    if (!manifest) {
      this.logger.error(
        `Bruno collection ${stringifyEntityRef(entity)}: no bruno.json or ` +
          `opencollection.yml/.yaml found at ${url}; entity ingested without ` +
          `collection metadata.`,
      );
      return this.withDerivedAnnotations(entity, url, origin);
    }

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

    // Nothing to enrich: hand back the input untouched rather than allocating
    // an identical copy. Note this is an allocation guard, not a correctness
    // one — the engine's no-change detection hashes the serialized result, not
    // object identity, so the outcome is the same either way. Processing always
    // restarts from the unprocessed entity, so for an authored descriptor that
    // omits title/description/version this branch is never taken.
    if (
      title === meta.title &&
      description === meta.description &&
      version === meta.version &&
      sourceLocation === existingSourceLocation &&
      definition === (entity as BrunoEntity).spec.definition &&
      requestCount === (entity as BrunoEntity).spec.requestCount &&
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
        ...(entity as BrunoEntity).spec,
        // Only written when generation succeeded. A transient failure — an
        // unreachable host, a parse error on one bad push — must not blank a
        // definition that was good a cycle ago. Same for the two counts.
        ...(definition !== undefined && { definition }),
        ...(requestCount !== undefined && { requestCount }),
      },
    };
  }

  async postProcessEntity?(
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
            `unparseable spec.owner "${spec.owner}": ${String(
              (e as Error)?.message ?? e,
            )}`,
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

    const linkedRefs = spec.partOf ?? [];

    for (const ref of linkedRefs) {
      let target: CompoundEntityRef;
      try {
        target = parseEntityRef(ref, {
          defaultKind: 'API',
          defaultNamespace: self.namespace,
        });
      } catch (e) {
        this.logger.warn(
          `Bruno collection ${stringifyEntityRef(entity)}: ignoring ` +
            `unparseable spec.partOf entry "${ref}": ${String(
              (e as Error)?.message ?? e,
            )}`,
        );
        continue;
      }
      // Both directions are emitted explicitly; the catalog does not derive the
      // reverse edge.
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
  /**
   * Returns a processor priority, which is used to determine the order in which
   * processors are run. The default priority is 20, and lower value means
   * that the processor runs earlier.
   * @returns A number representing the priority of the processor.
   */
  getPriority?(): number;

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

    const nextAnnotations: Record<string, string> = {
      ...annotations,
      ...(sourceLocation && {
        [SOURCE_LOCATION_ANNOTATION]: sourceLocation,
      }),
      [ORIGIN_ANNOTATION]: origin,
    };

    return {
      ...entity,
      metadata: {
        ...entity.metadata,
        annotations: nextAnnotations,
      },
    };
  }
}
