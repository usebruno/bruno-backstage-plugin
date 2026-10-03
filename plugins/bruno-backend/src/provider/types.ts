export type SourceOrigin = 'config' | 'ui';

export type SourceEntry = {
  url: string;
  name: string;
  title?: string;
  partOf: string[];
  owner?: string;
  origin: SourceOrigin;
};

export interface BrunoCollectionConfig {
  name: string;
  title?: string;
  type: 'url';
  url: string;
  partOf: string[];
  owner?: string;
}

export interface StoredCollection {
  name: string;
  title?: string;
  url: string;
  owner?: string;
  partOf: string[];
  createdBy: string;
  createdAt: string;
}

export interface StoredCollectionReader {
  list(): Promise<StoredCollection[]>;
}
