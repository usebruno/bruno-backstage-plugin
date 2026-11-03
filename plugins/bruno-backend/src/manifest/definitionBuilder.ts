import { LoggerService } from '@backstage/backend-plugin-api';
import { brunoToOpenCollection } from '@usebruno/converters';
import {
  parseCollection,
  parseEnvironment,
  parseFolder,
  parseRequest,
} from '@usebruno/filestore';
import {
  resolveCollectionVersion,
  sortByNameThenSequence,
} from '@usebruno/common';
import yaml from 'js-yaml';
import { errorMessage } from '../utils/errors';
import { joinPosix, posixBaseName, posixDirname } from '../posixPath';
import type { BuiltDefinition, CollectionManifest } from './types';

type Format = 'bru' | 'yml';

const FORMAT_CONFIG: Record<
  Format,
  { ext: string; collectionFile: string; folderFile: string }
> = {
  yml: {
    ext: '.yml',
    collectionFile: 'opencollection.yml',
    folderFile: 'folder.yml',
  },
  bru: {
    ext: '.bru',
    collectionFile: 'collection.bru',
    folderFile: 'folder.bru',
  },
};

const ENVIRONMENTS_DIR = 'environments';
const IGNORED_DIRS = new Set(['.git', 'node_modules']);
const EXPORTED_USING = 'bruno-for-backstage';
const YAML_DUMP_OPTIONS = {
  indent: 2,
  lineWidth: -1,
  noRefs: true,
  sortKeys: false,
};

interface CollectionItem {
  type?: string;
  name?: string;
  seq?: number;
  items?: CollectionItem[];
  [key: string]: unknown;
}

export function buildDefinition(
  tree: Map<string, string>,
  manifest: CollectionManifest,
  url: string,
  logger: LoggerService,
): BuiltDefinition {
  try {
    const format = manifest.format === 'opencollection' ? 'yml' : 'bru';
    const { brunoConfig, collectionRoot } = readCollectionConfig(tree, format);
    const items = traverse(tree, format, '', url, logger);
    const collection = {
      name: brunoConfig?.name ?? manifest.title ?? posixBaseName(url),
      brunoConfig,
      format,
      root: collectionRoot,
      items,
      environments: readEnvironments(tree, format),
    };

    const openCollection = brunoToOpenCollection(collection);
    const version = resolveCollectionVersion(brunoConfig, format === 'yml');
    if (version) {
      openCollection.info = { ...openCollection.info, version };
    } else if (openCollection.info) {
      delete openCollection.info.version;
    }
    openCollection.extensions = {
      ...openCollection.extensions,
      bruno: {
        ...openCollection.extensions?.bruno,
        exportedUsing: EXPORTED_USING,
      },
    };

    const docs = extractDocs(openCollection.docs);

    return {
      definition: yaml.dump(openCollection, YAML_DUMP_OPTIONS),
      requestCount: countRequests(items),
      ...(docs && { docs }),
    };
  } catch (e) {
    logger.warn(
      `Bruno collection ${url}: could not generate the OpenCollection ` +
        `definition: ${errorMessage(e)}`,
    );
    return { definitionOmitted: 'error' };
  }
}

export function extractDocs(docs: unknown): string | undefined {
  const content =
    docs && typeof docs === 'object'
      ? (docs as { content?: unknown }).content
      : docs;
  return typeof content === 'string' && content.trim() ? content : undefined;
}

function readCollectionConfig(tree: Map<string, string>, format: Format) {
  if (format === 'yml') {
    const parsed = parseCollection(
      tree.get(FORMAT_CONFIG.yml.collectionFile)!,
      {
        format: 'yml',
      },
    );
    return {
      brunoConfig: parsed.brunoConfig,
      collectionRoot: parsed.collectionRoot ?? {},
    };
  }
  const brunoConfig = JSON.parse(tree.get('bruno.json')!);
  const collectionBru = tree.get(FORMAT_CONFIG.bru.collectionFile);
  return {
    brunoConfig,
    collectionRoot:
      collectionBru !== undefined
        ? parseCollection(collectionBru, { format: 'bru' })
        : {},
  };
}

function traverse(
  tree: Map<string, string>,
  format: Format,
  dir: string,
  url: string,
  logger: LoggerService,
): CollectionItem[] {
  const { ext, collectionFile, folderFile } = FORMAT_CONFIG[format];
  const folders: CollectionItem[] = [];
  const requests: CollectionItem[] = [];

  for (const childDir of childDirs(tree, dir)) {
    const name = posixBaseName(childDir);
    if (IGNORED_DIRS.has(name) || (dir === '' && name === ENVIRONMENTS_DIR)) {
      continue;
    }
    const folder: CollectionItem = {
      name,
      type: 'folder',
      items: traverse(tree, format, childDir, url, logger),
    };
    const folderContent = tree.get(joinPosix(childDir, folderFile));
    if (folderContent !== undefined) {
      try {
        const root = parseFolder(folderContent, {
          format,
        });
        folder.root = root;
        folder.seq = root?.meta?.seq;
      } catch (e) {
        logger.warn(
          `Bruno collection ${url}: skipping invalid ${joinPosix(
            childDir,
            folderFile,
          )}: ${errorMessage(e)}`,
        );
      }
    }
    folders.push(folder);
  }

  for (const [path, content] of tree) {
    const file = posixBaseName(path);
    if (
      posixDirname(path) !== dir ||
      !file.endsWith(ext) ||
      file === collectionFile ||
      file === folderFile
    ) {
      continue;
    }
    try {
      const { items: _items, ...request } = parseRequest(content, { format });
      requests.push({ name: file, ...request });
    } catch (e) {
      logger.warn(
        `Bruno collection ${url}: skipping invalid ${path}: ${errorMessage(e)}`,
      );
    }
  }

  return [
    ...sortByNameThenSequence(folders as Required<CollectionItem>[]),
    ...requests.sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0)),
  ];
}

function childDirs(tree: Map<string, string>, dir: string): string[] {
  const prefix = dir === '' ? '' : `${dir}/`;
  const dirs = new Set<string>();
  for (const path of tree.keys()) {
    if (!path.startsWith(prefix)) {
      continue;
    }
    const rest = path.slice(prefix.length);
    const idx = rest.indexOf('/');
    if (idx !== -1) {
      dirs.add(prefix + rest.slice(0, idx));
    }
  }
  return [...dirs].sort();
}

function readEnvironments(tree: Map<string, string>, format: Format) {
  const { ext } = FORMAT_CONFIG[format];
  const environments: { name: string; variables: unknown[] }[] = [];
  for (const [path, content] of tree) {
    if (posixDirname(path) !== ENVIRONMENTS_DIR || !path.endsWith(ext)) {
      continue;
    }
    const parsed = parseEnvironment(
      format === 'bru' ? content.replace(/\r\n/g, '\n') : content,
      { format },
    );
    environments.push({
      ...parsed,
      name: posixBaseName(path).slice(0, -ext.length),
      variables: parsed?.variables ?? [],
    });
  }
  return environments.sort((a, b) => a.name.localeCompare(b.name));
}

function countRequests(items: CollectionItem[]): number {
  return items.reduce(
    (count, item) =>
      count + (item.type === 'folder' ? countRequests(item.items ?? []) : 1),
    0,
  );
}
