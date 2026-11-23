import {
  createExternalRouteRef,
  createRouteRef,
} from '@backstage/frontend-plugin-api';

export const brunoDashbaordRouteRef = createRouteRef();

export const registerCollectionRouteRef = createExternalRouteRef({
  defaultTarget: 'catalog-import.importPage',
});
