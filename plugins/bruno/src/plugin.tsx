import { createFrontendPlugin } from '@backstage/frontend-plugin-api';
import pluralize from 'pluralize';

import { registerCollectionRouteRef, brunoDashbaordRouteRef } from './routes';
import {
  brunoCardExtension,
  brunoDashboardPage,
  relatedApisCardExtension,
} from './extensions';

pluralize.addIrregularRule('bruno', 'bruno collections');

export const brunoPlugin = createFrontendPlugin({
  pluginId: 'bruno',
  extensions: [
    brunoCardExtension,
    relatedApisCardExtension,
    brunoDashboardPage,
  ],
  routes: {
    root: brunoDashbaordRouteRef,
  },
  externalRoutes: {
    registerCollection: registerCollectionRouteRef,
  },
});
