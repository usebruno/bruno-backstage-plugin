import { LoggerService, UrlReaderService } from '@backstage/backend-plugin-api';
import { Config } from '@backstage/config';
import { getCacheConfig } from '../service/brunoConfig';
import LRUCache from '../utils/lruCache';
import { TreeIdentity } from '../types';
import { createScmProviderRegistry } from '../scm';
import { ScmIntegrations } from '@backstage/integration';
import { ScmProvider, TreeIdentityCheck } from '../scm/types';
import { CacheEntry, CollectionSnapshot } from './types';
import { readTreeWithEtag } from '../scm/readTree';
import { detectManifest, isNotModified } from './utils';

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

  function unwrap(entry: CacheEntry): CollectionSnapshot | null {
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

  async function probe(url: string) {
    const provider = providers.byUrl(url);
    const normalized = provider.normalizeUrl(url);

    const cached = lruCache.lruRead(normalized);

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
            // TODO: Bring the definition builder here
            value: null,
            etag: read.etag,
            identity: nextIdentity,
            fetchedAt: Date.now(),
          }
        : // Both identities are stored for the manifest-less case too, so a repo
          // that is not a Bruno collection is revalidated just as cheaply.
          {
            kind: 'absent',
            etag: read.etag,
            identity: nextIdentity,
            fetchedAt: Date.now(),
          };
    } catch (err) {
      if (isNotModified(err) && reusable) {
        // The tree is byte-for-byte what we already parsed.
        logger.debug(`Bruno collection tree unchanged (ETag): ${normalized}`);
        const revalidated: CacheEntry = {
          ...reusable,
          // Carried forward HERE TOO, and this is load-bearing rather than
          // tidy. An entry with no stored identity — every entry on its first
          // cycle — makes tier 1 answer `changed` for want of an
          // `If-None-Match`, and it is this read that discovers nothing moved.
          // Dropping the identity tier 1 just learned would replay the empty
          // `If-None-Match` forever, so the free path would never be reached at
          // all: the seeding call has to be paid once, not every cycle.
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
