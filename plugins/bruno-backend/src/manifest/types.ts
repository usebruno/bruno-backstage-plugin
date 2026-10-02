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

export type ProbeDepth = 'manifest' | 'definition';

export type ProbeResult = CollectionManifest | CollectionSnapshot;

export interface BrunoManifestProbe {
  probe(
    url: string,
    buildBrunoDefinition?: false,
  ): Promise<CollectionManifest | null>;
  probe(
    url: string,
    buildBrunoDefinition: true,
  ): Promise<CollectionSnapshot | null>;
  probe(
    url: string,
    buildBrunoDefinition?: boolean,
  ): Promise<ProbeResult | null>;
  evict(url: string): void;
  normalize(url: string): string;
}

export interface DefaultBranchEntry {
  branch: string;
  fetchedAt: number;
}

interface CacheEntryFound {
  kind: 'found';
  depth: ProbeDepth;
  value: ProbeResult;
  etag: string | null;
  identity: TreeIdentity | null;
  fetchedAt: number;
}

interface CacheEntryAbsent {
  kind: 'absent';
  depth: ProbeDepth;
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
