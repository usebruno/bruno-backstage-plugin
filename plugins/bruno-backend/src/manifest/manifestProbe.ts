import {
  CacheService,
  LoggerService,
  UrlReaderService,
} from '@backstage/backend-plugin-api';
import { JsonObject } from '@backstage/types';
import { Config } from '@backstage/config';
import { NotFoundError } from '@backstage/errors';
import { getCacheConfig } from '../service/brunoConfig';
import { errorMessage } from '../utils/errors';
import { TreeIdentity } from '../types';
import { createScmProviderRegistry } from '../scm';
import { ScmIntegrations } from '@backstage/integration';
import { ScmProvider, TreeIdentityCheck } from '../scm/types';
import type {
  BrunoManifestProbe,
  CachedCollection,
  CollectionManifest,
  ManifestCacheEntry,
  StoredManifestEntry,
} from './types';
import { readTreeWithEtag } from '../scm/readTree';
import { detectManifest, isNotFound, isNotModified } from './utils';
import { buildDefinition } from './definitionBuilder';
import { BRUNO_JSON, OPEN_COLLECTION_YML } from '../scm/treeFilter';

const ROOT_MANIFEST_FILES = [OPEN_COLLECTION_YML, BRUNO_JSON];
const STORAGE_TTL_MS = 24 * 60 * 60 * 1000;

function valueOf(entry: StoredManifestEntry): CollectionManifest | null {
  return entry.kind === 'found' ? entry.value : null;
}

export function createManifestProbe(
  config: Config,
  reader: UrlReaderService,
  logger: LoggerService,
  cache?: CacheService,
): BrunoManifestProbe {
  const { ttlMs, failureTtlMs } = getCacheConfig(config, logger);
  const inFlight = new Map<string, Promise<CollectionManifest | null>>();
  const integrations = ScmIntegrations.fromConfig(config);
  const providers = createScmProviderRegistry(integrations);

  function normalize(url: string) {
    return providers.byUrl(url).normalizeUrl(url);
  }

  async function checkIdentity(
    provider: ScmProvider,
    url: string,
    cached: TreeIdentity | null,
  ): Promise<TreeIdentityCheck | null> {
    if (!provider.checkTreeIdentity) {
      return null;
    }
    try {
      return await provider.checkTreeIdentity(url, cached);
    } catch (e) {
      logger.debug(
        `Bruno collection tree identity check failed for ${url}; falling back ` +
          `to a full read: ${errorMessage(e)}`,
      );
      return null;
    }
  }

  async function resolveIdentity(
    provider: ScmProvider,
    normalized: string,
    previous: { identity: TreeIdentity | null } | undefined,
  ): Promise<{ identity: TreeIdentity | null; unchanged: boolean }> {
    const check = await checkIdentity(
      provider,
      normalized,
      previous?.identity ?? null,
    );
    const checkedIdentity =
      check && check.status !== 'unknown' ? check.identity ?? null : null;
    const unchanged = !!previous && check?.status === 'unchanged';
    if (unchanged) {
      logger.debug(
        `Bruno collection tree unchanged (conditional request): ${normalized}`,
      );
    }
    return {
      identity: checkedIdentity ?? previous?.identity ?? null,
      unchanged,
    };
  }

  async function defaultBranchFor(
    provider: ScmProvider,
    normalized: string,
  ): Promise<string> {
    const key = `branch:${provider.repoRootFromUrl(normalized)}`;
    const hit = await cache?.get<string>(key);
    if (hit) {
      return hit;
    }
    const branch = await provider.resolveDefaultBranch(normalized);
    await cache?.set(key, branch, { ttl: ttlMs });
    return branch;
  }

  async function readRootManifest(
    provider: ScmProvider,
    normalized: string,
  ): Promise<CollectionManifest | null> {
    const ref =
      provider.parseRepoUrl(normalized).ref ??
      (await defaultBranchFor(provider, normalized));

    for (const fileName of ROOT_MANIFEST_FILES) {
      let raw: string;
      try {
        const response = await reader.readUrl(
          provider.composeFileUrl(normalized, ref, fileName),
        );
        raw = (await response.buffer()).toString('utf-8');
      } catch (err) {
        if (isNotFound(err)) {
          continue;
        }
        throw err;
      }
      return detectManifest(new Map([[fileName, raw]]), normalized, logger);
    }

    if (!(await provider.treeExists(normalized, ref))) {
      throw new NotFoundError(
        `Repository, ref or path not found: ${normalized}`,
      );
    }
    return null;
  }

  async function store(key: string, entry: StoredManifestEntry) {
    await cache?.set(key, entry as unknown as JsonObject, {
      ttl: STORAGE_TTL_MS,
    });
  }

  async function run(
    provider: ScmProvider,
    normalized: string,
  ): Promise<CollectionManifest | null> {
    if (!cache) {
      return readRootManifest(provider, normalized);
    }

    const key = `manifest:${normalized}`;
    const cached = (await cache.get<JsonObject>(key)) as
      | ManifestCacheEntry
      | undefined;
    if (cached?.kind === 'error') {
      throw new Error(cached.message);
    }
    if (cached && Date.now() - cached.fetchedAt < ttlMs) {
      return valueOf(cached);
    }

    const { identity, unchanged } = await resolveIdentity(
      provider,
      normalized,
      cached,
    );

    if (cached && unchanged) {
      await store(key, { ...cached, identity, fetchedAt: Date.now() });
      return valueOf(cached);
    }

    let manifest: CollectionManifest | null;
    try {
      manifest = await readRootManifest(provider, normalized);
    } catch (err) {
      if (cached && !isNotFound(err)) {
        logger.warn(
          `Serving stale Bruno collection for ${normalized}: ${errorMessage(
            err,
          )}`,
        );
        await store(key, {
          ...cached,
          fetchedAt: Date.now() - ttlMs + failureTtlMs,
        });
        return valueOf(cached);
      }
      await cache.set(
        key,
        { kind: 'error', message: errorMessage(err) },
        { ttl: failureTtlMs },
      );
      throw err;
    }

    await store(
      key,
      manifest
        ? { kind: 'found', value: manifest, identity, fetchedAt: Date.now() }
        : { kind: 'absent', identity, fetchedAt: Date.now() },
    );
    return manifest;
  }

  function probe(url: string): Promise<CollectionManifest | null> {
    const provider = providers.byUrl(url);
    const normalized = provider.normalizeUrl(url);

    const pending = inFlight.get(normalized);
    if (pending) {
      return pending;
    }

    const promise = run(provider, normalized).finally(() =>
      inFlight.delete(normalized),
    );
    inFlight.set(normalized, promise);
    return promise;
  }

  async function readCollection(
    url: string,
    previous?: CachedCollection,
  ): Promise<CachedCollection> {
    const provider = providers.byUrl(url);
    const normalized = provider.normalizeUrl(url);
    const reusable = previous?.url === normalized ? previous : undefined;

    const { identity, unchanged } = await resolveIdentity(
      provider,
      normalized,
      reusable,
    );

    if (reusable && unchanged) {
      return { ...reusable, identity };
    }

    let read: Awaited<ReturnType<typeof readTreeWithEtag>>;
    try {
      read = await readTreeWithEtag(
        reader,
        normalized,
        logger,
        reusable?.treeEtag,
      );
    } catch (err) {
      if (reusable && isNotModified(err)) {
        logger.debug(`Bruno collection tree unchanged (ETag): ${normalized}`);
        return { ...reusable, identity };
      }
      throw err;
    }

    const manifest = detectManifest(read.files, normalized, logger);
    return {
      url: normalized,
      identity,
      treeEtag: read.etag || null,
      snapshot: manifest
        ? {
            ...manifest,
            ...buildDefinition(read.files, manifest, normalized, logger),
          }
        : null,
    };
  }

  return {
    probe,
    readCollection,
    normalize,
  };
}
