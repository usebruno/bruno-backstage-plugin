import { createFrontendPlugin } from '@backstage/frontend-plugin-api';
import pluralize from 'pluralize';

import { brunoDashbaordRouteRef, addBrunoEntityRouteRef } from './routes';
import {
  addBrunoEntityPage,
  brunoCardExtension,
  brunoDashboardPage,
  relatedApisCardExtension,
} from './extensions';
import { brunoApi } from './api/extension';

pluralize.addIrregularRule('bruno', 'bruno collections');

export const brunoPlugin = createFrontendPlugin({
  pluginId: 'bruno',
  extensions: [
    brunoCardExtension,
    relatedApisCardExtension,
    brunoDashboardPage,
    addBrunoEntityPage,
    brunoApi,
  ],
  routes: {
    brunoDashboard: brunoDashbaordRouteRef,
    addBrunoEntity: addBrunoEntityRouteRef,
  },
});
