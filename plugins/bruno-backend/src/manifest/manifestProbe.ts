import { LoggerService, UrlReaderService } from '@backstage/backend-plugin-api';
import { Config } from '@backstage/config';
import { getCacheConfig } from '../service/brunoConfig';
import LRUCache from '../utils/lruCache';
import { TreeIdentity } from '../types';
import { createScmProviderRegistry } from '../scm';
import { ScmIntegrations } from '@backstage/integration';
import { ScmProvider, TreeIdentityCheck } from '../scm/types';
import {
  CacheEntry,
  CollectionManifest,
  CollectionSnapshot,
  ProbeDepth,
} from './types';
import { readTreeWithEtag } from '../scm/readTree';
import { detectManifest, isNotFound, isNotModified } from './utils';
import { BRUNO_JSON, OPEN_COLLECTION_YML } from '../scm/treeFilter';

const ROOT_MANIFEST_FILES = [OPEN_COLLECTION_YML, BRUNO_JSON];

export function createManifestProbe(
  config: Config,
  reader: UrlReaderService,
  logger: LoggerService,
) {
  const { ttlMs, failureTtlMs, maxSize } = getCacheConfig(config, logger);
  const lruCache = new LRUCache<CacheEntry>(maxSize);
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

  function unwrap(
    entry: CacheEntry,
  ): CollectionManifest | CollectionSnapshot | null {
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
          `to a full read: ${String((e as Error)?.message ?? e)}`,
      );
      return null;
    }
  }

  async function readRootManifest(
    provider: ScmProvider,
    normalized: string,
  ): Promise<CollectionManifest | null> {
    const ref =
      provider.parseRepoUrl(normalized).ref ??
      (await provider.resolveDefaultBranch(normalized));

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
    return null;
  }

  async function probe(url: string, buildBrunoDefinition = false) {
    const provider = providers.byUrl(url);
    const normalized = provider.normalizeUrl(url);
    const depth: ProbeDepth = buildBrunoDefinition ? 'definition' : 'manifest';

    const hit = lruCache.lruRead(normalized);
    const cached = hit && satisfies(hit, depth) ? hit : undefined;

    if (cached && isFresh(cached, Date.now())) {
      return unwrap(cached);
    }

    const reusable = cached && cached.kind !== 'error' ? cached : null;

    let nextIdentity: TreeIdentity | null = reusable ? reusable.identity : null;

    let entry: CacheEntry;

    try {
      const check = reusable
        ? await checkIdentity(provider, normalized, reusable.identity)
        : null;

      if (reusable && check?.status === 'unchanged') {
        logger.debug(
          `Bruno collection tree unchanged (conditional request): ${normalized}`,
        );
        const revalidated: CacheEntry = {
          ...reusable,
          fetchedAt: Date.now(),
        };

        lruCache.lruSet(normalized, revalidated);
        return unwrap(revalidated);
      }
      if (check?.status === 'changed') {
        nextIdentity = check.identity;
      }

      if (!buildBrunoDefinition) {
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
        lruCache.lruSet(normalized, entry);
        return unwrap(entry);
      }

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
        : // Both identities are stored for the manifest-less case too, so a repo
          // that is not a Bruno collection is revalidated just as cheaply.
          {
            kind: 'absent',
            depth,
            etag: read.etag,
            identity: nextIdentity,
            fetchedAt: Date.now(),
          };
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
      lruCache.lruSet(normalized, {
        kind: 'error',
        message: String((err as Error)?.message ?? err),
        fetchedAt: Date.now(),
      });
      throw err;
    }
    lruCache.lruSet(normalized, entry);
    return unwrap(entry);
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
