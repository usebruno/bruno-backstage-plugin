import {
  BackstageCredentials,
  HttpAuthService,
  LoggerService,
  PermissionsService,
} from '@backstage/backend-plugin-api';
import { Config } from '@backstage/config';
import express from 'express';
import Router from 'express-promise-router';
import { UiCollectionStore } from './store/uiCollectionStore';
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
import { ScmIntegrations } from '@backstage/integration';
import { brunoEntityValidator } from './processor/BrunoEntitySchema';
import { createPullRequestService } from './pullRequest';
import { readPullRequestFields } from './pullRequest/request';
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
  buildBrunoEntity,
  CreatePullRequestResponse,
  toCatalogInfoYaml,
  DeleteCollectionResponse,
  LinkApisResponse,
  ListCollectionsResponse,
  ListLinksResponse,
  ProbeCollectionResponse,
  UnlinkApiResponse,
} from '@usebruno/backstage-plugin-bruno-common';
import { MiddlewareFactory } from '@backstage/backend-defaults/rootHttpRouter';
import {
  applyDocsEmbeddingHeaders,
  generateOcDocsHtml,
  missingDefinitionMessage,
  sendDocsErrorPage,
} from './utils/brunoApiDocs';

const validators = makeValidator();
const MAX_ENTITY_NAME_LENGTH = 63;
const MAX_TITLE_LENGTH = 255;

export async function createRouter(
  httpAuth: HttpAuthService,
  permissions: PermissionsService,
  logger: LoggerService,
  config: Config,
  catalog: CatalogService,
  probe: BrunoManifestProbe,
  uiCollectionStore: UiCollectionStore,
  runtimeLinksStore: RuntimeLinkStore,
  refreshSeconds: number,
): Promise<express.Router> {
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
  };

  const pullRequests = createPullRequestService({
    integrations: ScmIntegrations.fromConfig(config),
    logger,
  });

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
      refreshSeconds,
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

    res.status(201).json({
      name,
      title,
      namespace: 'default',
      entityRef: `bruno:default/${name}`,
      url: normalizedUrl,
      refreshSeconds,
    } satisfies AddCollectionResponse);
  });

  router.post('/collections/pull-requests', async (req, res) => {
    const credentials = await httpAuth.credentials(req, { allow: ['user'] });
    const body = req.body as { name?: unknown; title?: unknown };
    const name = readEntityName(body.name);
    const title = readEntityTitle(body.title);
    const fields = readPullRequestFields(req.body);

    const entity = buildBrunoEntity({
      name,
      title,
      owner: fields.owner,
      partOf: fields.partOf,
    });
    try {
      brunoEntityValidator(entity);
    } catch (e) {
      throw new InputError(`The collection is not valid: ${errorMessage(e)}`);
    }

    const entityRef = uiCollectionRef(name);
    if (await catalog.getEntityByRef(entityRef, { credentials })) {
      throw new ConflictError(
        `${entityRef} already exists in the catalog. Pick a different name.`,
      );
    }
    await assertNameAvailable(name);
    await assertApisExist(fields.partOf, credentials);

    const result = await pullRequests.open({
      collectionUrl: fields.collectionUrl,
      token: fields.token,
      name,
      filename: fields.filename,
      content: toCatalogInfoYaml(entity),
      title: fields.pullRequest.title,
      description: fields.pullRequest.description,
    });

    let locationRegistered = false;
    let locationError: string | undefined =
      'The catalog location could not be worked out for this repository.';
    if (result.location) {
      try {
        await catalog.addLocation(
          { type: 'url', target: result.location },
          { credentials },
        );
        locationRegistered = true;
        locationError = undefined;
      } catch (e) {
        locationRegistered = isConflict(e);
        locationError = locationRegistered ? undefined : errorMessage(e);
      }
    }

    res.status(201).json({
      ...result,
      locationRegistered,
      ...(locationError && { locationError }),
    } satisfies CreatePullRequestResponse);
  });

  router.post('/collections/probe', async (req, res) => {
    const credentials = await httpAuth.credentials(req, { allow: ['user'] });
    await authorize(
      { permission: brunoCollectionCreatePermission },
      credentials,
      'add Bruno collections',
    );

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

    res.json({
      deleted: true,
      name,
      refreshSeconds,
    } satisfies DeleteCollectionResponse);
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

    const yaml = (entity.spec as { definition?: unknown } | undefined)
      ?.definition;

    if (typeof yaml !== 'string' || !yaml) {
      sendDocsErrorPage(res, 404, missingDefinitionMessage(entity));
      return;
    }
    const theme = req.query.theme === 'dark' ? 'dark' : 'light';
    const title = entity.metadata.title ?? entity.metadata.name;

    res.type('text/html').send(generateOcDocsHtml(yaml, title, theme));
  });

  const middleware = MiddlewareFactory.create({ logger, config });
  router.use(middleware.error());

  return router;
}

function isConflict(error: unknown): boolean {
  const candidate = error as {
    name?: string;
    statusCode?: number;
    cause?: { name?: string };
  };
  return (
    candidate?.name === 'ConflictError' ||
    candidate?.statusCode === 409 ||
    candidate?.cause?.name === 'ConflictError'
  );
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
