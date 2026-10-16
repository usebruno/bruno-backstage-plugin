import { createApiRef } from '@backstage/core-plugin-api';
import {
  AddCollectionRequest,
  AddCollectionResponse,
  DeleteCollectionResponse,
  ListCollectionsResponse,
  ProbeCollectionResponse,
  UpdateCollectionRequest,
  UpdateCollectionResponse,
} from '@usebruno/backstage-plugin-bruno-common';

export interface BrunoApi {
  listCollections(): Promise<ListCollectionsResponse>;
  addCollection(request: AddCollectionRequest): Promise<AddCollectionResponse>;
  probeCollection(url: string): Promise<ProbeCollectionResponse>;
  deleteCollection(name: string): Promise<DeleteCollectionResponse>;
  updateCollection(
    name: string,
    request: UpdateCollectionRequest,
  ): Promise<UpdateCollectionResponse>;
  getDocsUrl(
    namespace: string,
    name: string,
    theme?: 'light' | 'dark',
  ): Promise<string>;
}

export const brunoApiRef = createApiRef<BrunoApi>({
  id: 'plugin.bruno.service',
});
