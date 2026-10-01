import {
  DatabaseService,
  HttpAuthService,
  HttpRouterService,
  LoggerService,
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
import { readOptionalApiRefs } from './utils/readOptionalApiRefs';
import { BrunoManifestProbe } from './manifest/manifestProbe';
import { describeRefs } from './utils/describeRefs';
import { collectionNameFromUrl } from './provider/utils';

const ENTITY_NAME_PATTERN = /^[a-zA-Z0-9]([-_.a-zA-Z0-9]*[a-zA-Z0-9])?$/;
const MAX_ENTITY_NAME_LENGTH = 63;
const MAX_TITLE_LENGTH = 255;

export async function createRouter(
  httpRouter: HttpRouterService,
  httpAuth: HttpAuthService,
  logger: LoggerService,
  config: Config,
  database: DatabaseService,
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

  const router = Router();
  router.use(express.json());

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  router.get('/collections', async (_req, res) => {
    const uiCollections = uiCollectionStore.listAll();
    res.json({
      collections: uiCollections,
      refreshSeconds,
    });
  });

  router.post('/collections', async (req, res) => {
    requireRuntimeWrites('Adding a collection');
    const credentials = await httpAuth.credentials(req, { allow: ['user'] });
    const createdBy = credentials.principal.userEntityRef;
    const body = req.body as {
      name: unknown;
      title: unknown;
      url: unknown;
      owner?: unknown;
      partOf: unknown;
      createdBy: unknown;
      createdAt: unknown;
    };

    const url = body.url;

    if (typeof url !== 'string' || !url.trim()) {
      throw new InputError('A collection url is required.');
    }

    const name = body.name;
    if (typeof name !== 'string' || !name.trim()) {
      throw new InputError('An entity name is required.');
    }
    if (
      name.length > MAX_ENTITY_NAME_LENGTH ||
      !ENTITY_NAME_PATTERN.test(name)
    ) {
      throw new InputError(
        `"${name}" is not a valid entity name. Use up to ` +
          `${MAX_ENTITY_NAME_LENGTH} letters, digits, dashes, underscores and ` +
          'dots, starting and ending with a letter or digit.',
      );
    }

    const title = body.title;
    if (typeof title !== 'string' || !title.trim()) {
      throw new InputError('An entity title is required.');
    }

    if (title.length > MAX_TITLE_LENGTH) {
      throw new InputError(
        `A title is at most ${MAX_TITLE_LENGTH} characters.`,
      );
    }

    const owner =
      typeof body.owner === 'string' && body.owner ? body.owner : undefined;

    const partOf = readOptionalApiRefs(body.partOf);
    let normalizedUrl;
    try {
      normalizedUrl = probe.normalize(url);
    } catch (e) {
      throw new InputError(
        `Backstage could not use this URL: ${String(
          (e as Error)?.message ?? e,
        )}`,
      );
    }

    let snapshot;
    try {
      snapshot = await probe.probe(url);
    } catch (e) {
      throw new InputError(
        `Backstage could not read this URL: ${String(
          (e as Error)?.message ?? e,
        )}`,
      );
    }
    if (!snapshot) {
      throw new InputError(
        `No bruno.json or opencollection.yml/.yaml found at ${normalizedUrl}. ` +
          'Point at the folder that holds the collection.',
      );
    }

    if (partOf.length > 0) {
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
    }

    const existing = await uiCollectionStore.getByName(name);
    if (existing) {
      throw new ConflictError(
        `A collection named "${name}" has already been added from the Bruno UI ` +
          `(${existing.url}). Pick a different name.`,
      );
    }
    for (const entry of readBrunoCollections(config, logger)) {
      const configName = entry.name;
      if (
        configName.toLocaleLowerCase('en-US') ===
        name.toLocaleLowerCase('en-US')
      ) {
        throw new ConflictError(
          `A collection named "${name}" is already defined in app-config.yaml ` +
            `(${entry.url}), and a configured collection always wins. Pick a ` +
            'different name.',
        );
      }
    }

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
    });
  });

  return router;
}
