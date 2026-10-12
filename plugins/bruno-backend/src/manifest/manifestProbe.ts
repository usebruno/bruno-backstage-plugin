import { LoggerService, UrlReaderService } from '@backstage/backend-plugin-api';
import { Config } from '@backstage/config';
import { NotFoundError } from '@backstage/errors';
import { getCacheConfig } from '../service/brunoConfig';
import LRUCache from '../utils/lruCache';
import { errorMessage } from '../utils/errors';
import { TreeIdentity } from '../types';
import { createScmProviderRegistry } from '../scm';
import { ScmIntegrations } from '@backstage/integration';
import { ScmProvider, TreeIdentityCheck } from '../scm/types';
import type {
  BrunoManifestProbe,
  CacheEntry,
  CachedCollection,
  CollectionManifest,
  DefaultBranchEntry,
} from './types';
import { readTreeWithEtag } from '../scm/readTree';
import { detectManifest, isNotFound, isNotModified } from './utils';
import { buildDefinition } from './definitionBuilder';
import { BRUNO_JSON, OPEN_COLLECTION_YML } from '../scm/treeFilter';

const ROOT_MANIFEST_FILES = [OPEN_COLLECTION_YML, BRUNO_JSON];

export function createManifestProbe(
  config: Config,
  reader: UrlReaderService,
  logger: LoggerService,
): BrunoManifestProbe {
  const { ttlMs, failureTtlMs, maxSize } = getCacheConfig(config, logger);
  const lruCache = new LRUCache<CacheEntry>(maxSize);
  const defaultBranches = new LRUCache<DefaultBranchEntry>(maxSize);
  const inFlight = new Map<string, Promise<CollectionManifest | null>>();
  const integrations = ScmIntegrations.fromConfig(config);
  const providers = createScmProviderRegistry(integrations);

  function normalize(url: string) {
    return providers.byUrl(url).normalizeUrl(url);
  }

  function isFresh(entry: CacheEntry, now: number): boolean {
    const ttl = entry.kind === 'error' ? failureTtlMs : ttlMs;
    return now - entry.fetchedAt < ttl;
  }

  function unwrap(entry: CacheEntry): CollectionManifest | null {
    if (entry.kind === 'error') {
      throw new Error(entry.message);
    }
    return entry.kind === 'found' ? entry.value : null;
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

  async function defaultBranchFor(
    provider: ScmProvider,
    normalized: string,
  ): Promise<string> {
    const repoRoot = provider.repoRootFromUrl(normalized);
    const hit = defaultBranches.lruRead(repoRoot);
    if (hit && Date.now() - hit.fetchedAt < ttlMs) {
      return hit.branch;
    }
    const branch = await provider.resolveDefaultBranch(normalized);
    defaultBranches.lruSet(repoRoot, { branch, fetchedAt: Date.now() });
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

  async function run(
    provider: ScmProvider,
    normalized: string,
  ): Promise<CollectionManifest | null> {
    const cached = lruCache.lruRead(normalized);

    if (cached && isFresh(cached, Date.now())) {
      return unwrap(cached);
    }

    const reusable = cached && cached.kind !== 'error' ? cached : null;

    let nextIdentity: TreeIdentity | null = reusable ? reusable.identity : null;

    let entry: CacheEntry;

    try {
      const check = await checkIdentity(
        provider,
        normalized,
        reusable ? reusable.identity : null,
      );
      const checkedIdentity =
        check && check.status !== 'unknown' ? check.identity ?? null : null;

      if (reusable && check?.status === 'unchanged') {
        logger.debug(
          `Bruno collection tree unchanged (conditional request): ${normalized}`,
        );
        const revalidated: CacheEntry = {
          ...reusable,
          identity: checkedIdentity ?? reusable.identity,
          fetchedAt: Date.now(),
        };

        lruCache.lruSet(normalized, revalidated);
        return unwrap(revalidated);
      }
      nextIdentity = checkedIdentity ?? nextIdentity;

      const manifest = await readRootManifest(provider, normalized);
      entry = manifest
        ? {
            kind: 'found',
            value: manifest,
            identity: nextIdentity,
            fetchedAt: Date.now(),
          }
        : {
            kind: 'absent',
            identity: nextIdentity,
            fetchedAt: Date.now(),
          };
    } catch (err) {
      if (reusable && !isNotFound(err)) {
        logger.warn(
          `Serving stale Bruno collection for ${normalized}: ${errorMessage(
            err,
          )}`,
        );
        lruCache.lruSet(normalized, {
          ...reusable,
          fetchedAt: Date.now() - ttlMs + failureTtlMs,
        });
        return unwrap(reusable);
      }
      lruCache.lruSet(normalized, {
        kind: 'error',
        message: errorMessage(err),
        fetchedAt: Date.now(),
      });
      throw err;
    }
    lruCache.lruSet(normalized, entry);
    return unwrap(entry);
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

    const check = await checkIdentity(
      provider,
      normalized,
      reusable?.identity ?? null,
    );
    const checkedIdentity =
      check && check.status !== 'unknown' ? check.identity ?? null : null;
    const identity = checkedIdentity ?? reusable?.identity ?? null;

    if (reusable && check?.status === 'unchanged') {
      logger.debug(
        `Bruno collection tree unchanged (conditional request): ${normalized}`,
      );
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

  function evict(url: string) {
    lruCache.lruDelete(normalize(url));
  }

  return {
    probe,
    readCollection,
    normalize,
    evict,
  };
}
