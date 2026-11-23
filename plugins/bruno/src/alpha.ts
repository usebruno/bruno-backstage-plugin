import { createFrontendPlugin } from '@backstage/frontend-plugin-api';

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
import { addBrunoPluralRule } from './lib/pluralRules';

export { brunoAppModule, brunoCatalogModule } from './module';
export { brunoTranslationRef } from './translation';

addBrunoPluralRule();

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
