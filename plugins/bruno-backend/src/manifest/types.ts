import { CollectionManifest } from '@usebruno/backstage-plugin-bruno-common';
import { TreeIdentity } from '../types';

export type { CollectionManifest };

export interface BuiltDefinition {
  definition?: string;
  definitionOmitted?: 'error';
  requestCount?: number;
}

export interface CollectionSnapshot
  extends CollectionManifest,
    BuiltDefinition {}

export interface CachedCollection {
  url: string;
  identity: TreeIdentity | null;
  treeEtag: string | null;
  snapshot: CollectionSnapshot | null;
}

export interface BrunoManifestProbe {
  probe(url: string): Promise<CollectionManifest | null>;
  readCollection(
    url: string,
    previous?: CachedCollection,
  ): Promise<CachedCollection>;
  evict(url: string): void;
  normalize(url: string): string;
}

export interface DefaultBranchEntry {
  branch: string;
  fetchedAt: number;
}

interface CacheEntryFound {
  kind: 'found';
  value: CollectionManifest;
  identity: TreeIdentity | null;
  fetchedAt: number;
}

interface CacheEntryAbsent {
  kind: 'absent';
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
