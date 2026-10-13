import { createFrontendPlugin } from '@backstage/frontend-plugin-api';
import pluralize from 'pluralize';

import { brunoDashbaordRouteRef, addBrunoEntityRouteRef } from './routes';
import {
  addBrunoEntityPage,
  brunoCardExtension,
  brunoDashboardPage,
  collectionDocsContent,
  editUiCollectionMenuItem,
  deleteUiCollectionIconLink,
  fetchInBrunoIconLink,
  relatedApisCardExtension,
} from './extensions';
import { brunoApi } from './api/extension';

pluralize.addIrregularRule('bruno', 'bruno collections');

export const brunoPlugin = createFrontendPlugin({
  pluginId: 'bruno',
  extensions: [
    brunoCardExtension,
    relatedApisCardExtension,
    collectionDocsContent,
    fetchInBrunoIconLink,
    editUiCollectionMenuItem,
    deleteUiCollectionIconLink,
    brunoDashboardPage,
    addBrunoEntityPage,
    brunoApi,
  ],
  routes: {
    brunoDashboard: brunoDashbaordRouteRef,
    addBrunoEntity: addBrunoEntityRouteRef,
  },
});
