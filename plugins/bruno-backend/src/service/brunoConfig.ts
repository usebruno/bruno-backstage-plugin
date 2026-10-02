import { LoggerService } from '@backstage/backend-plugin-api';
import { Config } from '@backstage/config';
import { assertError } from '@backstage/errors';
import { CacheConfig } from './types';

const DEFAULT_TTL_SECONDS = 60;
const DEFAULT_FAILURE_TTL_SECONDS = 60;
const DEFAULT_MAX_CACHE_SIZE = 100;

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
