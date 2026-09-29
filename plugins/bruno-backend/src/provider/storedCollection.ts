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
