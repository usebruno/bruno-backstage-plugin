import { LoggerService, UrlReaderService } from '@backstage/backend-plugin-api';
import { Config } from '@backstage/config';
import { NotFoundError } from '@backstage/errors';
import { getCacheConfig } from '../service/brunoConfig';
import LRUCache from '../utils/lruCache';
import { TreeIdentity } from '../types';
import { createScmProviderRegistry } from '../scm';
import { ScmIntegrations } from '@backstage/integration';
import { ScmProvider, TreeIdentityCheck } from '../scm/types';
import type {
  CacheEntry,
  CollectionManifest,
  CollectionSnapshot,
  DefaultBranchEntry,
  ProbeDepth,
  ProbeResult,
} from './types';
import { readTreeWithEtag } from '../scm/readTree';
import { detectManifest, isNotFound, isNotModified } from './utils';
import { BRUNO_JSON, OPEN_COLLECTION_YML } from '../scm/treeFilter';

const ROOT_MANIFEST_FILES = [OPEN_COLLECTION_YML, BRUNO_JSON];

function errorMessage(err: unknown): string {
  return String((err as Error)?.message ?? err);
}

export interface BrunoManifestProbe {
  // TODO: Remove `null` from here
  probe(url: string): Promise<CollectionSnapshot | null>;
  evict(url: string): void;
  normalize(url: string): string;
}

export function createManifestProbe(
  config: Config,
  reader: UrlReaderService,
  logger: LoggerService,
): BrunoManifestProbe {
  const { ttlMs, failureTtlMs, maxSize } = getCacheConfig(config, logger);
  const lruCache = new LRUCache<CacheEntry>(maxSize);
  const defaultBranches = new LRUCache<DefaultBranchEntry>(maxSize);
  const inFlight = new Map<string, Promise<ProbeResult | null>>();
  const integrations = ScmIntegrations.fromConfig(config);
  const providers = createScmProviderRegistry(integrations);

  function normalize(url: string) {
    return providers.byUrl(url).normalizeUrl(url);
  }

  function isFresh(entry: CacheEntry, now: number): boolean {
    const ttl = entry.kind === 'error' ? failureTtlMs : ttlMs;
    return now - entry.fetchedAt < ttl;
  }

  function satisfies(entry: CacheEntry, depth: ProbeDepth): boolean {
    return (
      entry.kind === 'error' ||
      depth === 'manifest' ||
      entry.depth === 'definition'
    );
  }

  function unwrap(entry: CacheEntry): ProbeResult | null {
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
    depth: ProbeDepth,
  ): Promise<ProbeResult | null> {
    const hit = lruCache.lruRead(normalized);
    const cached = hit && satisfies(hit, depth) ? hit : undefined;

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

      if (depth === 'manifest') {
        const manifest = await readRootManifest(provider, normalized);
        entry = manifest
          ? {
              kind: 'found',
              depth,
              value: manifest,
              etag: null,
              identity: nextIdentity,
              fetchedAt: Date.now(),
            }
          : {
              kind: 'absent',
              depth,
              etag: null,
              identity: nextIdentity,
              fetchedAt: Date.now(),
            };
      } else {
        const read = await readTreeWithEtag(
          reader,
          normalized,
          logger,
          reusable?.etag,
        );
        const manifest = detectManifest(read.files, normalized, logger);

        entry = manifest
          ? {
              kind: 'found',
              depth,
              // TODO: Bring the definition builder here
              value: manifest,
              etag: read.etag,
              identity: nextIdentity,
              fetchedAt: Date.now(),
            }
          : {
              kind: 'absent',
              depth,
              etag: read.etag,
              identity: nextIdentity,
              fetchedAt: Date.now(),
            };
      }
    } catch (err) {
      if (isNotModified(err) && reusable) {
        logger.debug(`Bruno collection tree unchanged (ETag): ${normalized}`);
        const revalidated: CacheEntry = {
          ...reusable,
          identity: nextIdentity,
          fetchedAt: Date.now(),
        };
        lruCache.lruSet(normalized, revalidated);
        return unwrap(revalidated);
      }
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

  function probe(
    url: string,
    buildBrunoDefinition?: false,
  ): Promise<CollectionManifest | null>;
  function probe(
    url: string,
    buildBrunoDefinition: true,
  ): Promise<CollectionSnapshot | null>;
  function probe(
    url: string,
    buildBrunoDefinition?: boolean,
  ): Promise<ProbeResult | null>;
  async function probe(
    url: string,
    buildBrunoDefinition = false,
  ): Promise<ProbeResult | null> {
    const provider = providers.byUrl(url);
    const normalized = provider.normalizeUrl(url);
    const depth: ProbeDepth = buildBrunoDefinition ? 'definition' : 'manifest';
    const key = `${depth}:${normalized}`;

    const pending = inFlight.get(key);
    if (pending) {
      return pending;
    }

    const promise = run(provider, normalized, depth).finally(() =>
      inFlight.delete(key),
    );
    inFlight.set(key, promise);
    return promise;
  }

  function evict(url: string) {
    lruCache.lruDelete(normalize(url));
  }

  return {
    probe,
    normalize,
    evict,
  };
}
