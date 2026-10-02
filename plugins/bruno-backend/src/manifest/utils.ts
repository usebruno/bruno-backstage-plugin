import { LoggerService } from '@backstage/backend-plugin-api';
import { CollectionManifest, ManifestMetadata } from './types';
import { isBrunoManifest, isOpenCollectionManifest } from '../scm/treeFilter';
import { posixDirname } from '../posixPath';
import yaml from 'js-yaml';
import { NotFoundError, NotModifiedError } from '@backstage/errors';

const MAX_DESCRIPTION_LENGTH = 1000;
const MAX_LABEL_LENGTH = 255;

export function detectManifest(
  tree: Map<string, string>,
  url: string,
  logger: LoggerService,
): CollectionManifest | null {
  const openCollectionPath = findShallowest(tree, isOpenCollectionManifest);
  if (openCollectionPath) {
    return {
      format: 'opencollection',
      manifestPath: openCollectionPath,
      rootPrefix: posixDirname(openCollectionPath),
      ...extractOpenCollection(tree.get(openCollectionPath)!, url, logger),
    };
  }

  const brunoJsonPath = findShallowest(tree, isBrunoManifest);
  if (brunoJsonPath) {
    return {
      format: 'bru',
      manifestPath: brunoJsonPath,
      rootPrefix: posixDirname(brunoJsonPath),
      ...extractBrunoJson(tree.get(brunoJsonPath)!, url, logger),
    };
  }

  return null;
}

function findShallowest(
  tree: Map<string, string>,
  matches: (relPath: string) => boolean,
): string | undefined {
  let best: string | undefined;
  for (const key of tree.keys()) {
    if (!matches(key)) {
      continue;
    }
    if (
      best === undefined ||
      key.length < best.length ||
      (key.length === best.length && key < best)
    ) {
      best = key;
    }
  }
  return best;
}

function extractOpenCollection(
  raw: string,
  url: string,
  logger: LoggerService,
): ManifestMetadata {
  let parsed: {
    info?: { name?: unknown; summary?: unknown; version?: unknown };
  };
  try {
    parsed = (yaml.load(raw) ?? {}) as typeof parsed;
  } catch (e) {
    logger.warn(
      `Could not parse opencollection.yml at ${url}: ${String(
        (e as Error)?.message ?? e,
      )}`,
    );
    return {};
  }
  const info = parsed.info ?? {};
  return {
    name: kebabCase(info.name),
    title: label(info.name),
    version: version(info.version),
    description: description(info.summary),
  };
}

function extractBrunoJson(
  raw: string,
  url: string,
  logger: LoggerService,
): ManifestMetadata {
  let parsed: { name?: unknown; version?: unknown; description?: unknown };
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    logger.warn(
      `Could not parse bruno.json at ${url}: ${String(
        (e as Error)?.message ?? e,
      )}`,
    );
    return {};
  }
  // `JSON.parse('null')` and `JSON.parse('"x"')` return without throwing, so
  // the catch above does not cover them; reading a property off the result
  // would throw out of the extractor and be misreported as a read failure.
  if (!parsed || typeof parsed !== 'object') {
    logger.warn(`Ignoring non-object bruno.json at ${url}`);
    return {};
  }
  return {
    name: kebabCase(parsed.name),
    title: label(parsed.name),
    version: version(parsed.version),
    description: description(parsed.description),
  };
}

function kebabCase(value: unknown) {
  if (typeof value !== 'string') {
    return undefined;
  }
  return value
    .trim()
    .slice(0, MAX_LABEL_LENGTH)
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function label(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, MAX_LABEL_LENGTH) : undefined;
}

function version(value: unknown): string | undefined {
  if (value === undefined || value === null || typeof value === 'object') {
    return undefined;
  }
  return label(String(value));
}

function description(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const line = value
    .split('\n')
    .map(l => l.trim())
    .find(l => l !== '');
  return line ? line.slice(0, MAX_DESCRIPTION_LENGTH) : undefined;
}

export function isNotModified(e: unknown): boolean {
  return (
    e instanceof NotModifiedError || (e as Error)?.name === 'NotModifiedError'
  );
}

export function isNotFound(e: unknown): boolean {
  return e instanceof NotFoundError || (e as Error)?.name === 'NotFoundError';
}
