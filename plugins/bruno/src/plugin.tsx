import { createFrontendPlugin } from '@backstage/frontend-plugin-api';
import pluralize from 'pluralize';

import { registerCollectionRouteRef, rootRouteRef } from './routes';
import {
  brunoCardExtension,
  brunoCollectionsPage,
  relatedApisCardExtension,
} from './extensions';

pluralize.addIrregularRule('bruno', 'bruno collections');

export const brunoPlugin = createFrontendPlugin({
  pluginId: 'bruno',
  extensions: [
    brunoCardExtension,
    relatedApisCardExtension,
    brunoCollectionsPage,
  ],
  routes: {
    root: rootRouteRef,
  },
  externalRoutes: {
    registerCollection: registerCollectionRouteRef,
  },
});
