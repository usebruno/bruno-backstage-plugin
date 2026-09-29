import { LoggerService } from '@backstage/backend-plugin-api';
import { Config } from '@backstage/config';
import { assertError } from '@backstage/errors';

export interface BrunoConfig extends Config {
  bruno: {
    cacheTtlSeconds?: number;
    failureTtlMs?: number;
  };
}

const DEFAULT_TTL_MS = 60_000;
const DEFAULT_FAILURE_TTL_MS = 60_000;
const DEFAULT_MAX = 100;
const MAX_DESCRIPTION_LENGTH = 1000;
const MAX_LABEL_LENGTH = 255;

export function readCacheTtlMs(config: Config): number | null {
  const ttl = config.getOptionalString('bruno.cacheTtlSeconds');
  return ttl == null ? null : parseInt(ttl, 10) * 1000;
}

export function getCacheConfig(
  config: Config,
  logger: LoggerService,
): {
  ttlMs: number;
  failureTtlMs: number;
  maxSize: number;
} {
  try {
    const ttlMs =
      config.getOptionalNumber('bruno.cacheTtlMs') ?? DEFAULT_TTL_MS;
    const failureTtlMs =
      config.getOptionalNumber('bruno.failureTtlMs') ?? DEFAULT_FAILURE_TTL_MS;
    const maxSize =
      config.getOptionalNumber('bruno.maxCacheSize') ?? DEFAULT_MAX;
    return {
      ttlMs,
      failureTtlMs,
      maxSize,
    };
  } catch (err) {
    assertError(err);
    logger.error(`Bad bruno config: ${err.message}`);
    return {
      ttlMs: DEFAULT_TTL_MS,
      failureTtlMs: DEFAULT_FAILURE_TTL_MS,
      maxSize: DEFAULT_MAX,
    };
  }
}
