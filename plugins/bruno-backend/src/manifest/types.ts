import { TreeIdentity } from '../types';

export interface CollectionManifest {
  format: 'bru' | 'opencollection';
  manifestPath: string;
  rootPrefix: string;
  name?: string;
  title?: string;
  version?: string;
  description?: string;
}

export interface CollectionSnapshot extends CollectionManifest {
  definition?: string;
  definitionBytes: number;
  definitionOmitted?: 'size' | 'error';
  requestCount?: number;
}

interface CacheEntryFound {
  kind: 'found';
  // value: CollectionSnapshot;
  etag: string | null;
  identity: TreeIdentity | null;
  fetchedAt: number;
}

interface CacheEntryAbsent {
  kind: 'absent';
  etag: string | null;
  identity: TreeIdentity | null;
  fetchedAt: number;
}

interface CacheEntryError {
  kind: 'error';
  message: string;
  fetchedAt: number;
}

export type CacheEntry = CacheEntryFound | CacheEntryAbsent | CacheEntryError;

export type ManifestMetadata = Pick<
  CollectionManifest,
  'name' | 'version' | 'description' | 'title'
>;
