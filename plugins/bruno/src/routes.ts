import {
  createExternalRouteRef,
  createRouteRef,
} from '@backstage/frontend-plugin-api';

export const rootRouteRef = createRouteRef();

export const registerCollectionRouteRef = createExternalRouteRef({
  defaultTarget: 'catalog-import.importPage',
});
