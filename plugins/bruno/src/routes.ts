import {
  createExternalRouteRef,
  createRouteRef,
} from '@backstage/core-plugin-api';

export const brunoDashboardRouteRef = createRouteRef({ id: 'bruno:dashboard' });

export const addBrunoEntityRouteRef = createRouteRef({
  id: 'bruno:add-entity',
});

export const catalogIndexRouteRef = createExternalRouteRef({
  id: 'bruno:catalog-index',
  optional: true,
  defaultTarget: 'catalog.catalogIndex',
});
