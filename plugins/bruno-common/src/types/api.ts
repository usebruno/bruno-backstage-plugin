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
  | {
      found: true;
      manifest: CollectionManifest;
    }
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

export interface CreatePullRequestRequest {
  collectionUrl: string;
  token: string;
  name: string;
  title: string;
  owner?: string;
  partOf: string[];
  filename: string;
  pullRequest: {
    title: string;
    description: string;
  };
}

export interface CreatePullRequestResponse {
  provider: string;
  link: string;
  number: number;
  branch: string;
  baseBranch: string;
  path: string;
  location?: string;
  locationRegistered: boolean;
  locationError?: string;
}
