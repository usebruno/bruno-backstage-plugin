export interface CollectionManifest {
  format: 'bru' | 'opencollection';
  manifestPath: string;
  rootPrefix: string;
  name?: string;
  title?: string;
  version?: string;
  description?: string;
}
