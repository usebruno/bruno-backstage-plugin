import { createFrontendPlugin } from '@backstage/frontend-plugin-api';
import pluralize from 'pluralize';

import { brunoDashboardRouteRef, addBrunoEntityRouteRef } from './routes';
import {
  addBrunoEntityPage,
  brunoCardExtension,
  brunoDashboardPage,
  brunoCollectionContent,
  apiCollectionsContent,
  editUiCollectionMenuItem,
  deleteUiCollectionMenuItem,
  openInBrunoIconLink,
  relatedApisCardExtension,
} from './extensions';
import { brunoApi } from './api/extension';

pluralize.addIrregularRule('bruno', 'bruno collections');

export const brunoPlugin = createFrontendPlugin({
  pluginId: 'bruno',
  extensions: [
    brunoCardExtension,
    relatedApisCardExtension,
    brunoCollectionContent,
    apiCollectionsContent,
    openInBrunoIconLink,
    editUiCollectionMenuItem,
    deleteUiCollectionMenuItem,
    brunoDashboardPage,
    addBrunoEntityPage,
    brunoApi,
  ],
  routes: {
    brunoDashboard: brunoDashboardRouteRef,
    addBrunoEntity: addBrunoEntityRouteRef,
  },
});
