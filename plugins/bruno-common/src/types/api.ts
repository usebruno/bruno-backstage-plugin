import { CollectionManifest } from './manifestProbe';
import { UiCollectionRow } from './uiCollection';

export interface ListCollectionsResponse {
  collections: UiCollectionRow[];
  refreshSeconds: number;
}

export interface AddCollectionRequest {
  name: string;
  title: string;
  url: string;
  owner?: string;
  partOf?: string[];
}

export interface AddCollectionResponse {
  name: string;
  title: string;
  namespace: 'default';
  entityRef: string;
  url: string;
  refreshSeconds: number;
}

export type ProbeCollectionResponse =
  | ({ found: true } & Pick<
      CollectionManifest,
      'format' | 'manifestPath' | 'name' | 'version' | 'description'
    >)
  | { found: false; reason: 'no-manifest' }
  | { found: false; reason: 'unreadable'; message: string };

export interface DeleteCollectionResponse {
  deleted: true;
  name: string;
  refreshSeconds: number;
}

export interface LinkApisRequest {
  collectionRef: string;
  apiRefs: string[];
}

export interface LinkApisResponse {
  linked: true;
  collectionRef: string;
  apiRefs: string[];
  refreshRequested: boolean;
}

export interface UnlinkApiRequest {
  collectionRef: string;
  apiRef: string;
}

export interface UnlinkApiResponse {
  unlinked: true;
  collectionRef: string;
  apiRefs: string[];
  refreshRequested: boolean;
}

export interface ListLinksResponse {
  apiRefs: string[];
}
