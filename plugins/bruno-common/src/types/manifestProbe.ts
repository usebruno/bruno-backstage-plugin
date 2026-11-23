export type CollectionFormat = 'bru' | 'opencollection';

export interface CollectionManifest {
  format: CollectionFormat;
  manifestPath: string;
  rootPrefix: string;
  name?: string;
  title?: string;
  version?: string;
  description?: string;
}
