import { createFrontendPlugin } from '@backstage/frontend-plugin-api';

import { registerCollectionRouteRef, rootRouteRef } from './routes';
import { brunoCardExtension, relatedApisCardExtension } from './extensions';

export const brunoPlugin = createFrontendPlugin({
  pluginId: 'bruno',
  extensions: [brunoCardExtension, relatedApisCardExtension],
  routes: {
    root: rootRouteRef,
  },
  externalRoutes: {
    registerCollection: registerCollectionRouteRef,
  },
});
