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
import { readOptionalApiRefs, readOwnerRef } from './utils/entityRefs';
import { errorMessage } from './utils/errors';
import { makeValidator, stringifyEntityRef } from '@backstage/catalog-model';
import {
  AuthorizePermissionRequest,
  AuthorizeResult,
} from '@backstage/plugin-permission-common';
import {
  brunoCollectionCreatePermission,
  brunoCollectionDeletePermission,
  catalogEntityReadPermission,
  AddCollectionResponse,
  DeleteCollectionResponse,
  ListCollectionsResponse,
  ProbeCollectionResponse,
  UpdateCollectionResponse,
  brunoCollectionUpdatePermission,
  BrunoEntity,
  BRUNO_KIND,
  MAX_ENTITY_NAME_LENGTH,
  MAX_ENTITY_TITLE_LENGTH,
} from '@usebruno/backstage-plugin-bruno-common';
import { MiddlewareFactory } from '@backstage/backend-defaults/rootHttpRouter';
import {
  applyDocsEmbeddingHeaders,
  generateBrunoApiDocs,
  missingDefinitionMessage,
  sendDocsErrorPage,
} from './utils/brunoApiDocs';
import { BRUNO_COLLECTIONS_TOPIC } from './constants';
import { createScmProviderRegistry } from './scm';
import { ScmIntegrations } from '@backstage/integration';

const validators = makeValidator();

export async function createRouter(
  httpAuth: HttpAuthService,
  auth: AuthService,
  permissions: PermissionsService,
  logger: LoggerService,
  config: Config,
  catalog: CatalogService,
  probe: BrunoManifestProbe,
  uiCollectionStore: UiCollectionStore,
  events: EventsService,
): Promise<express.Router> {
  const integrations = ScmIntegrations.fromConfig(config);
  const providers = createScmProviderRegistry(integrations);
  const requireRuntimeWrites = (what: string): void => {
    if (!isRuntimeWritesAllowed(config)) {
      throw new NotAllowedError(
        `${what} in this Backstage instance is disabled. Record this in the collection's catalog-info.yaml.`,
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

  const readCollectionUrl = (raw: unknown): string => {
    if (typeof raw !== 'string' || !raw.trim()) {
      throw new InputError('A collection url is required.');
    }
    return raw;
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
    if (raw.length > MAX_ENTITY_TITLE_LENGTH) {
      throw new InputError(
        `A title is at most ${MAX_ENTITY_TITLE_LENGTH} characters.`,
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

    const url = readCollectionUrl(body.url);

    const name = readEntityName(body.name);
    const title = readEntityTitle(body.title);

    const owner = readOwnerRef(body.owner);
    if (!owner) {
      throw new InputError('An owner entity reference is required.');
    }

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
      entityRef: uiCollectionRef(name),
      url: normalizedUrl,
    } satisfies AddCollectionResponse);
  });

  router.post('/collections/probe', async (req, res) => {
    await httpAuth.credentials(req, { allow: ['user'] });

    const url = readCollectionUrl((req.body as { url?: unknown }).url);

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

  router.get('/entities/:namespace/:name/docs', async (req, res) => {
    applyDocsEmbeddingHeaders(res, config);
    const credentials = await httpAuth.credentials(req, {
      allow: ['user', 'service'],
      allowLimitedAccess: true,
    });
    const { namespace, name } = req.params;
    const entity = await catalog.getEntityByRef(
      { kind: BRUNO_KIND, namespace, name },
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

    const yaml = (entity.spec as BrunoEntity['spec'] | undefined)?.definition;

    if (typeof yaml !== 'string' || !yaml) {
      sendDocsErrorPage(res, 404, missingDefinitionMessage(entity));
      return;
    }
    const url = (entity.spec as BrunoEntity['spec']).url;

    // Only the "Open in Bruno" button needs the repo, so the docs render without it.
    let repoRootUrl: string | undefined;
    if (url) {
      try {
        const provider = providers.byUrl(url);
        repoRootUrl = provider.repoRootFromUrl(provider.normalizeUrl(url));
      } catch (e) {
        logger.warn(
          `Could not resolve the repository of the Bruno collection ` +
            `${namespace}/${name}: ${errorMessage(e)}`,
        );
      }
    }

    const theme = req.query.theme === 'dark' ? 'dark' : 'light';
    const title = entity.metadata.title ?? entity.metadata.name;
    const appBaseUrl = config.getOptionalString('app.baseUrl');
    const appOrigin = appBaseUrl ? new URL(appBaseUrl).origin : undefined;

    res
      .type('text/html')
      .send(generateBrunoApiDocs(repoRootUrl, yaml, title, theme, appOrigin));
  });

  const middleware = MiddlewareFactory.create({ logger, config });
  router.use(middleware.error());

  return router;
}

function uiCollectionRef(name: string): string {
  return stringifyEntityRef({ kind: BRUNO_KIND, namespace: 'default', name });
}
