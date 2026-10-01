import { LoggerService } from '@backstage/backend-plugin-api';
import { Config } from '@backstage/config';
import { assertError } from '@backstage/errors';
import { CacheConfig } from './types';
import { BrunoCollectionConfig } from '../provider/types';
import { errorMessage } from '../utils/errors';

const DEFAULT_TTL_SECONDS = 60;
const DEFAULT_FAILURE_TTL_SECONDS = 60;
const DEFAULT_MAX_CACHE_SIZE = 100;
const DEFAULT_FREQUENCY_SECONDS = 1800;

function readPositiveNumber(
  config: Config,
  key: string,
  fallback: number,
  logger: LoggerService,
): number {
  try {
    const value = config.getOptionalNumber(key);
    if (value === undefined) {
      return fallback;
    }
    if (!Number.isFinite(value) || value <= 0) {
      logger.warn(
        `Ignoring ${key}=${value}: must be a positive number, using ${fallback}`,
      );
      return fallback;
    }
    return value;
  } catch (err) {
    assertError(err);
    logger.warn(`Ignoring ${key}: ${err.message}, using ${fallback}`);
    return fallback;
  }
}

export function getCacheConfig(
  config: Config,
  logger: LoggerService,
): CacheConfig {
  return {
    ttlMs:
      readPositiveNumber(
        config,
        'bruno.cacheTtlSeconds',
        DEFAULT_TTL_SECONDS,
        logger,
      ) * 1000,
    failureTtlMs:
      readPositiveNumber(
        config,
        'bruno.failureTtlSeconds',
        DEFAULT_FAILURE_TTL_SECONDS,
        logger,
      ) * 1000,
    maxSize: Math.floor(
      readPositiveNumber(
        config,
        'bruno.maxCacheSize',
        DEFAULT_MAX_CACHE_SIZE,
        logger,
      ),
    ),
  };
}

export function readBrunoCollections(
  config: Config,
  logger?: LoggerService,
): BrunoCollectionConfig[] {
  const brunoConfig = config.getOptionalConfig('bruno');
  if (!brunoConfig) {
    return [];
  }

  const collections: BrunoCollectionConfig[] = [];
  const entries = brunoConfig.getOptionalConfigArray('collections') ?? [];

  for (const [index, c] of entries.entries()) {
    try {
      const type = c.getString('type');
      if (type !== 'url') {
        logger?.error(
          `bruno.collections[${index}]: unsupported type "${type}" ` +
            '(only "url" is supported); skipping.',
        );
        continue;
      }
      collections.push({
        type: 'url',
        name: c.getString('name'),
        title: c.getOptionalString('title'),
        url: c.getString('url'),
        partOf: readPartOf(c.getOptional('partOf')),
        owner: c.getOptionalString('owner'),
      });
    } catch (e) {
      logger?.error(
        `bruno.collections[${index}]: ${errorMessage(e)}; skipping.`,
      );
    }
  }

  return collections;
}

function readPartOf(value: unknown): string[] {
  if (typeof value === 'string') {
    return [value];
  }
  if (Array.isArray(value) && value.every(v => typeof v === 'string')) {
    return value;
  }
  return [];
}

export function isRuntimeWritesAllowed(config: Config) {
  const value = config.getOptionalBoolean('bruno.allowRuntimeWrites');
  return value == null ? false : value;
}

export function readRefreshSeconds(config: Config): number {
  return (
    config
      .getOptionalConfig('bruno.schedule')
      ?.getOptionalNumber('frequencySeconds') ?? DEFAULT_FREQUENCY_SECONDS
  );
}
