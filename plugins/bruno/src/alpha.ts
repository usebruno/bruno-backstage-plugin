import { createFrontendPlugin } from '@backstage/frontend-plugin-api';
import pluralize from 'pluralize';

import {
  brunoDashboardRouteRef,
  addBrunoEntityRouteRef,
  catalogIndexRouteRef,
} from './routes';
import {
  addBrunoEntityPage,
  brunoCardExtension,
  collectionInfoCardExtension,
  brunoDashboardPage,
  brunoCollectionContent,
  apiCollectionsContent,
  editUiCollectionMenuItem,
  deleteUiCollectionMenuItem,
  relatedApisCardExtension,
} from './extensions';
import { brunoApi } from './api/extension';

export { brunoAppModule, brunoCatalogModule } from './module';

pluralize.addIrregularRule('bruno', 'bruno collections');

export default createFrontendPlugin({
  pluginId: 'bruno',
  extensions: [
    brunoCardExtension,
    collectionInfoCardExtension,
    relatedApisCardExtension,
    brunoCollectionContent,
    apiCollectionsContent,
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
  externalRoutes: {
    catalogIndex: catalogIndexRouteRef,
  },
});
