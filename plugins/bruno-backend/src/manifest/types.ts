import { CollectionManifest } from '@usebruno/backstage-plugin-bruno-common';
import { TreeIdentity } from '../types';

export type { CollectionManifest };

export interface BuiltDefinition {
  definition?: string;
  definitionOmitted?: 'error';
  requestCount?: number;
  docs?: string;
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
  normalize(url: string): string;
}

export type StoredManifestEntry =
  | {
      kind: 'found';
      value: CollectionManifest;
      identity: TreeIdentity | null;
      fetchedAt: number;
    }
  | {
      kind: 'absent';
      identity: TreeIdentity | null;
      fetchedAt: number;
    };

export type ManifestCacheEntry =
  | StoredManifestEntry
  | { kind: 'error'; message: string };

export type ManifestMetadata = Pick<
  CollectionManifest,
  'name' | 'version' | 'description' | 'title'
>;
