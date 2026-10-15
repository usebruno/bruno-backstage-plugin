import {
  AuthService,
  BackstageCredentials,
  HttpAuthService,
  LoggerService,
  PermissionsService,
} from '@backstage/backend-plugin-api';
import { Config } from '@backstage/config';
import { EventsService } from '@backstage/plugin-events-node';
import express from 'express';
import Router from 'express-promise-router';
import {
  UiCollectionChanges,
  UiCollectionStore,
} from './store/uiCollectionStore';
import { RuntimeLinkStore } from './store/runtimeLinksStore';
import {
  ConflictError,
  InputError,
  NotAllowedError,
  NotFoundError,
} from '@backstage/errors';
import { CatalogService } from '@backstage/plugin-catalog-node';
import {
  isRuntimeWritesAllowed,
  readBrunoCollections,
} from './service/brunoConfig';
import { BrunoManifestProbe } from './manifest/types';
import { describeRefs } from './utils/describeRefs';
import {
  normaliseApiRef,
  readApiRef,
  readApiRefs,
  readCollectionRef,
  readOptionalApiRefs,
  readOwnerRef,
} from './utils/entityRefs';
import { errorMessage } from './utils/errors';
import {
  Entity,
  makeValidator,
  stringifyEntityRef,
} from '@backstage/catalog-model';
import {
  AuthorizePermissionRequest,
  AuthorizeResult,
} from '@backstage/plugin-permission-common';
import {
  brunoCollectionCreatePermission,
  brunoCollectionDeletePermission,
  brunoLinkCreatePermission,
  brunoLinkDeletePermission,
  catalogEntityReadPermission,
  AddCollectionResponse,
  DeleteCollectionResponse,
  LinkApisResponse,
  ListCollectionsResponse,
  ListLinksResponse,
  ProbeCollectionResponse,
  UnlinkApiResponse,
  UpdateCollectionResponse,
  brunoCollectionUpdatePermission,
  BrunoEntity,
} from '@usebruno/backstage-plugin-bruno-common';
import { MiddlewareFactory } from '@backstage/backend-defaults/rootHttpRouter';
import {
  applyDocsEmbeddingHeaders,
  generateOcDocsHtml,
  missingDefinitionMessage,
  sendDocsErrorPage,
} from './utils/brunoApiDocs';
import { BRUNO_COLLECTIONS_TOPIC } from './constants';
import { createScmProviderRegistry } from './scm';
import { ScmIntegrations } from '@backstage/integration';

const validators = makeValidator();
const MAX_ENTITY_NAME_LENGTH = 63;
const MAX_TITLE_LENGTH = 255;

export async function createRouter(
  httpAuth: HttpAuthService,
  auth: AuthService,
  permissions: PermissionsService,
  logger: LoggerService,
  config: Config,
  catalog: CatalogService,
  probe: BrunoManifestProbe,
  uiCollectionStore: UiCollectionStore,
  runtimeLinksStore: RuntimeLinkStore,
  events: EventsService,
): Promise<express.Router> {
  const integrations = ScmIntegrations.fromConfig(config);
  const providers = createScmProviderRegistry(integrations);
  const requireRuntimeWrites = (what: string): void => {
    if (!isRuntimeWritesAllowed(config)) {
      throw new NotAllowedError(
        `${what} in this Backstage instance is disabled. Record this in the collection\'s catalog-info.yaml.`,
      );
    }
  };

  const authorize = async (
    request: AuthorizePermissionRequest,
    credentials: BackstageCredentials,
    what: string,
  ): Promise<void> => {
    const [decision] = await permissions.authorize([request], {
      credentials,
    });
    if (decision.result !== AuthorizeResult.ALLOW) {
      throw new NotAllowedError(`You are not allowed to ${what}.`);
    }
  };

  const requestRefresh = async (
    entityRef: string,
    credentials: Parameters<typeof catalog.refreshEntity>[1]['credentials'],
  ): Promise<boolean> => {
    try {
      await catalog.refreshEntity(entityRef, { credentials });
      return true;
    } catch (e) {
      logger.warn(
        `Could not schedule an immediate refresh of ${entityRef} after a ` +
          "runtime link change; the relation will follow on the catalog's own " +
          'next processing cycle.',
        e instanceof Error ? e : new Error(String(e)),
      );
      return false;
    }
  };

  const publishCollectionsChanged = async (name: string): Promise<void> => {
    try {
      await events.publish({
        topic: BRUNO_COLLECTIONS_TOPIC,
        eventPayload: { name },
      });
    } catch (e) {
      logger.warn(
        `Could not announce the change to the UI collection "${name}"; the ` +
          "catalog picks it up on the Bruno provider's next scheduled refresh.",
        e instanceof Error ? e : new Error(String(e)),
      );
    }
  };

  const readEntityName = (raw: unknown): string => {
    if (typeof raw !== 'string' || !raw.trim()) {
      throw new InputError('An entity name is required.');
    }
    if (!validators.isValidEntityName(raw)) {
      throw new InputError(
        `"${raw}" is not a valid entity name. Use up to ` +
          `${MAX_ENTITY_NAME_LENGTH} letters, digits, dashes, underscores and ` +
          'dots, starting and ending with a letter or digit.',
      );
    }
    return raw;
  };

  const readEntityTitle = (raw: unknown): string => {
    if (typeof raw !== 'string' || !raw.trim()) {
      throw new InputError('An entity title is required.');
    }
    if (raw.length > MAX_TITLE_LENGTH) {
      throw new InputError(
        `A title is at most ${MAX_TITLE_LENGTH} characters.`,
      );
    }
    return raw;
  };

  const assertApisExist = async (
    partOf: string[],
    credentials: BackstageCredentials,
  ): Promise<void> => {
    if (partOf.length === 0) {
      return;
    }
    const apis = await catalog.getEntitiesByRefs(
      { entityRefs: partOf },
      { credentials },
    );
    const unknownRefs = partOf.filter((_ref, index) => !apis.items[index]);
    if (unknownRefs.length > 0) {
      throw new NotFoundError(
        `${describeRefs(unknownRefs)} ${
          unknownRefs.length === 1 ? 'does' : 'do'
        } not exist in the catalog, so ${
          unknownRefs.length === 1 ? 'it' : 'they'
        } cannot be listed in this collection's \`partOf\`.`,
      );
    }
  };

  const assertNameAvailable = async (name: string): Promise<void> => {
    const existing = await uiCollectionStore.getByName(name);
    if (existing) {
      throw new ConflictError(
        `A collection named "${name}" has already been added from the Bruno UI ` +
          `(${existing.url}). Pick a different name.`,
      );
    }
    for (const entry of readBrunoCollections(config, logger)) {
      if (
        entry.name.toLocaleLowerCase('en-US') ===
        name.toLocaleLowerCase('en-US')
      ) {
        throw new ConflictError(
          `A collection named "${name}" is already defined in app-config.yaml ` +
            `(${entry.url}), and a configured collection always wins. Pick a ` +
            'different name.',
        );
      }
    }
    const entityRef = uiCollectionRef(name);
    const entity = await catalog.getEntityByRef(entityRef, {
      credentials: await auth.getOwnServiceCredentials(),
    });
    if (entity) {
      throw new ConflictError(
        `${entityRef} already exists in the catalog. Pick a different name.`,
      );
    }
  };

  const comparePartOfs = (originalPartOf: string[], newPartOf: string[]) => {
    if (originalPartOf.length !== newPartOf.length) {
      return false;
    }
    const originalPartOfSet = new Set(originalPartOf);

    return newPartOf.every(ref => originalPartOfSet.has(ref));
  };

  const router = Router();
  router.use(express.json());

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  router.get('/collections', async (req, res) => {
    const credentials = await httpAuth.credentials(req);
    const uiCollections = await uiCollectionStore.listAll();
    const decisions =
      uiCollections.length === 0
        ? []
        : await permissions.authorize(
            uiCollections.map(row => ({
              permission: catalogEntityReadPermission,
              resourceRef: uiCollectionRef(row.name),
            })),
            { credentials },
          );
    res.json({
      collections: uiCollections.filter(
        (_row, index) => decisions[index].result === AuthorizeResult.ALLOW,
      ),
    } satisfies ListCollectionsResponse);
  });

  router.post('/collections', async (req, res) => {
    requireRuntimeWrites('Adding a collection');
    const credentials = await httpAuth.credentials(req, { allow: ['user'] });
    await authorize(
      { permission: brunoCollectionCreatePermission },
      credentials,
      'add Bruno collections',
    );
    const createdBy = credentials.principal.userEntityRef;
    const body = req.body as {
      name: unknown;
      title: unknown;
      url: unknown;
      owner?: unknown;
      partOf: unknown;
    };

    const url = body.url;

    if (typeof url !== 'string' || !url.trim()) {
      throw new InputError('A collection url is required.');
    }

    const name = readEntityName(body.name);
    const title = readEntityTitle(body.title);

    const owner = readOwnerRef(body.owner);

    const partOf = readOptionalApiRefs(body.partOf);
    let normalizedUrl;
    try {
      normalizedUrl = probe.normalize(url);
    } catch (e) {
      throw new InputError(
        `Backstage could not use this URL: ${errorMessage(e)}`,
      );
    }

    let snapshot;
    try {
      snapshot = await probe.probe(url);
    } catch (e) {
      throw new InputError(
        `Backstage could not read this URL: ${errorMessage(e)}`,
      );
    }
    if (!snapshot) {
      throw new InputError(
        `No bruno.json or opencollection.yml found at ${normalizedUrl}. ` +
          'Point at the folder that holds the collection.',
      );
    }

    await assertApisExist(partOf, credentials);
    await assertNameAvailable(name);

    await uiCollectionStore.insert({
      name,
      title,
      url: normalizedUrl,
      owner,
      partOf,
      createdBy,
    });
    await publishCollectionsChanged(name);

    res.status(201).json({
      name,
      title,
      namespace: 'default',
      entityRef: `bruno:default/${name}`,
      url: normalizedUrl,
    } satisfies AddCollectionResponse);
  });

  router.post('/collections/probe', async (req, res) => {
    await httpAuth.credentials(req, { allow: ['user'] });

    const url = (req.body as { url?: unknown }).url;
    if (typeof url !== 'string' || !url.trim()) {
      throw new InputError('A collection url is required.');
    }

    let snapshot;
    try {
      snapshot = await probe.probe(url);
    } catch (e) {
      const message = errorMessage(e);
      logger.info(`Bruno collection probe failed for ${url}: ${message}`);
      res.status(400).json({
        found: false,
        reason: 'unreadable',
        message,
      } satisfies ProbeCollectionResponse);
      return;
    }

    if (!snapshot) {
      res.json({
        found: false,
        reason: 'no-manifest',
      } satisfies ProbeCollectionResponse);
      return;
    }

    res.json({
      found: true,
      manifest: snapshot,
    } satisfies ProbeCollectionResponse);
  });

  router.delete('/collections/:name', async (req, res) => {
    requireRuntimeWrites('Deleting a collection');
    const credentials = await httpAuth.credentials(req, { allow: ['user'] });
    const { name } = req.params;
    await authorize(
      {
        permission: brunoCollectionDeletePermission,
        resourceRef: uiCollectionRef(name),
      },
      credentials,
      `delete the collection "${name}"`,
    );
    const removed = await uiCollectionStore.delete(name);
    if (!removed) {
      throw new NotFoundError(
        `No collection named "${name}" was added from the Bruno UI. ` +
          'Collections defined in app-config.yaml, or by a catalog-info.yaml in ' +
          'source control, are removed by editing that file.',
      );
    }

    try {
      const droppedLinks = await runtimeLinksStore.deleteForCollection(
        uiCollectionRef(name),
      );
      if (droppedLinks > 0) {
        logger.info(
          `Removed ${droppedLinks} runtime link(s) along with the UI ` +
            `collection "${name}".`,
        );
      }
    } catch (error) {
      logger.warn(
        `Removed the UI collection "${name}" but could not remove its runtime ` +
          'links; they are inert, and name an entity that no longer exists.',
        error instanceof Error ? error : new Error(String(error)),
      );
    }

    await publishCollectionsChanged(name);

    res.json({
      deleted: true,
      name,
    } satisfies DeleteCollectionResponse);
  });

  router.post('/collections/:name/update', async (req, res) => {
    requireRuntimeWrites('Editing a collection');
    const credentials = await httpAuth.credentials(req, { allow: ['user'] });
    const { name } = req.params;
    const body = req.body as {
      title?: unknown;
      owner?: unknown;
      partOf?: unknown;
    };
    await authorize(
      {
        permission: brunoCollectionUpdatePermission,
        resourceRef: uiCollectionRef(name),
      },
      credentials,
      `update the collection "${name}"`,
    );

    const current = await uiCollectionStore.getByName(name);
    if (!current) {
      throw new NotFoundError(
        `No collection named "${name}" was added from the Bruno UI. ` +
          'Collections defined in app-config.yaml, or by a catalog-info.yaml in ' +
          'source control, are edited in that file.',
      );
    }
    const collectionRef = uiCollectionRef(current.name);

    const title =
      body.title === undefined ? undefined : readEntityTitle(body.title);
    const owner =
      body.owner === undefined ? undefined : readOwnerRef(body.owner);
    const partOf =
      body.partOf === undefined ? undefined : readOptionalApiRefs(body.partOf);

    if (partOf) {
      await assertApisExist(
        partOf.filter(ref => !current.partOf.includes(ref)),
        credentials,
      );
    }

    const changes: UiCollectionChanges = {
      ...(title !== undefined && title !== current.title && { title }),
      ...(owner !== undefined && owner !== current.owner && { owner }),
      ...(partOf !== undefined &&
        !comparePartOfs(current.partOf, partOf) && { partOf }),
    };
    const rowChanged = Object.keys(changes).length > 0;

    if (rowChanged) {
      await uiCollectionStore.update(current.name, changes);
      await publishCollectionsChanged(current.name);
    }

    const updatedOwner = changes.owner ?? current.owner;
    res.json({
      updated: true,
      name: current.name,
      entityRef: collectionRef,
      title: changes.title ?? current.title,
      ...(updatedOwner && { owner: updatedOwner }),
      partOf: changes.partOf ?? current.partOf,
    } satisfies UpdateCollectionResponse);
  });

  router.get('/links', async (req, res) => {
    await httpAuth.credentials(req, { allow: ['service'] });
    if (req.query.collection === undefined) {
      res.json({ links: await runtimeLinksStore.listAll() });
      return;
    }
    const collectionRef = readCollectionRef(req.query.collection);
    res.json({
      apiRefs: await runtimeLinksStore.listForCollection(collectionRef),
    } satisfies ListLinksResponse);
  });

  router.post('/links', async (req, res) => {
    requireRuntimeWrites('Linking an API to a collection');
    const credentials = await httpAuth.credentials(req, { allow: ['user'] });
    const createdBy = credentials.principal.userEntityRef;

    const body = req.body as {
      collectionRef?: unknown;
      apiRefs?: unknown;
    };
    const collectionRef = readCollectionRef(body.collectionRef);
    const apiRefs = readApiRefs(body.apiRefs);
    await authorize(
      { permission: brunoLinkCreatePermission, resourceRef: collectionRef },
      credentials,
      `link APIs to ${collectionRef}`,
    );

    const collection = await catalog.getEntityByRef(collectionRef, {
      credentials,
    });

    if (!collection) {
      throw new NotFoundError(
        `No entity ${collectionRef} exists in the catalog, so it cannot be ` +
          'linked. A collection has to be registered before it can be linked ' +
          'to an API.',
      );
    }

    if (collection.kind.toLocaleLowerCase('en-US') !== 'bruno') {
      throw new InputError(
        `${collectionRef} is a ${collection.kind} entity, not a Bruno ` +
          'collection. Only a Bruno collection can hold a link to an API.',
      );
    }

    const apis = await catalog.getEntitiesByRefs(
      { entityRefs: apiRefs },
      { credentials },
    );
    const unknownRefs = apiRefs.filter((_ref, index) => !apis.items[index]);
    if (unknownRefs.length > 0) {
      throw new NotFoundError(
        `${describeRefs(unknownRefs)} ${
          unknownRefs.length === 1 ? 'does' : 'do'
        } not exist in the catalog, so linking would produce a relation ` +
          'pointing at nothing.',
      );
    }

    const declared = declaredPartOf(collection);
    const alreadyDeclared = apiRefs.filter(ref => declared.includes(ref));
    if (alreadyDeclared.length > 0) {
      throw new ConflictError(
        `${describeRefs(alreadyDeclared)} ${
          alreadyDeclared.length === 1 ? 'is' : 'are'
        } already listed in ${collectionRef}'s \`spec.partOf\`, so the link is ` +
          'declared in source control. There is nothing to add here.',
      );
    }

    const existing = new Set(
      await runtimeLinksStore.listForCollection(collectionRef),
    );
    const alreadyLinked = apiRefs.filter(ref => existing.has(ref));
    if (alreadyLinked.length > 0) {
      throw new ConflictError(
        `${describeRefs(alreadyLinked)} ${
          alreadyLinked.length === 1 ? 'is' : 'are'
        } already linked to ${collectionRef} in this Backstage instance.`,
      );
    }

    await runtimeLinksStore.insert(
      apiRefs.map(apiRef => ({ collectionRef, apiRef, createdBy })),
    );
    const refreshRequested = await requestRefresh(collectionRef, credentials);

    res.status(201).json({
      linked: true,
      collectionRef,
      apiRefs,
      refreshRequested,
    } satisfies LinkApisResponse);
  });

  router.delete('/links', async (req, res) => {
    requireRuntimeWrites('Deleting a link of an API to collection');
    const credentials = await httpAuth.credentials(req, { allow: ['user'] });
    const collectionRef = readCollectionRef(req.query.collection);
    const apiRef = readApiRef(req.query.api);
    await authorize(
      { permission: brunoLinkDeletePermission, resourceRef: collectionRef },
      credentials,
      `unlink APIs from ${collectionRef}`,
    );

    const removed = await runtimeLinksStore.delete(collectionRef, apiRef);
    if (!removed) {
      throw new NotFoundError(
        `${apiRef} is not linked to ${collectionRef} in this Backstage ` +
          "instance. A link declared by `spec.partOf` in the collection's " +
          'descriptor, or by `partOf` on its app-config entry, is removed by ' +
          'editing that file.',
      );
    }
    const refreshRequested = await requestRefresh(collectionRef, credentials);

    res.json({
      unlinked: true,
      collectionRef,
      apiRefs: [apiRef],
      refreshRequested,
    } satisfies UnlinkApiResponse);
  });

  router.get('/entities/:namespace/:name/docs', async (req, res) => {
    applyDocsEmbeddingHeaders(res, config);
    const credentials = await httpAuth.credentials(req, {
      allow: ['user', 'service'],
      allowLimitedAccess: true,
    });
    const { namespace, name } = req.params;
    const entity = await catalog.getEntityByRef(
      { kind: 'Bruno', namespace, name },
      { credentials },
    );
    if (!entity) {
      sendDocsErrorPage(
        res,
        404,
        `No Bruno collection named ${namespace}/${name}.`,
      );
      return;
    }

    if (entity.kind.toLocaleLowerCase('en-US') !== 'bruno') {
      sendDocsErrorPage(
        res,
        400,
        `${namespace}/${name} is a ${entity.kind} entity, not a Bruno ` +
          'collection, so it has no OpenCollection document.',
      );
      return;
    }

    const yaml = (entity.spec as BrunoEntity['spec'] | undefined)?.definition;

    if (typeof yaml !== 'string' || !yaml) {
      sendDocsErrorPage(res, 404, missingDefinitionMessage(entity));
      return;
    }
    const url = (entity.spec as BrunoEntity['spec']).url;

    const provider = providers.byUrl(url);
    const normalizedUrl = provider.normalizeUrl(url);
    const repoRootUrl = provider.repoRootFromUrl(normalizedUrl);

    const theme = req.query.theme === 'dark' ? 'dark' : 'light';
    const title = entity.metadata.title ?? entity.metadata.name;

    res
      .type('text/html')
      .send(generateOcDocsHtml(repoRootUrl, yaml, title, theme));
  });

  const middleware = MiddlewareFactory.create({ logger, config });
  router.use(middleware.error());

  return router;
}

function uiCollectionRef(name: string): string {
  return stringifyEntityRef({ kind: 'Bruno', namespace: 'default', name });
}

function declaredPartOf(collection: Entity): string[] {
  const raw = (collection.spec as { partOf?: unknown } | undefined)?.partOf;
  if (!Array.isArray(raw)) {
    return [];
  }
  const refs: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string' || !entry) {
      continue;
    }
    try {
      refs.push(normaliseApiRef(entry));
    } catch {
      continue;
    }
  }
  return refs;
}
