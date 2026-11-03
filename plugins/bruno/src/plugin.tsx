import {
  createApiFactory,
  createComponentExtension,
  createPlugin,
  createRoutableExtension,
  discoveryApiRef,
  fetchApiRef,
} from '@backstage/core-plugin-api';
import { addBrunoPluralRule } from './lib/pluralRules';
import { brunoApiRef } from './api/BrunoApi';
import { BrunoClient } from './api/BrunoClient';
import {
  addBrunoEntityRouteRef,
  brunoDashboardRouteRef,
  catalogIndexRouteRef,
} from './routes';

addBrunoPluralRule();

export const brunoPlugin = createPlugin({
  id: 'bruno',
  apis: [
    createApiFactory({
      api: brunoApiRef,
      deps: { discoveryApi: discoveryApiRef, fetchApi: fetchApiRef },
      factory: ({ discoveryApi, fetchApi }) =>
        new BrunoClient({ discoveryApi, fetchApi }),
    }),
  ],
  routes: {
    brunoDashboard: brunoDashboardRouteRef,
    addBrunoEntity: addBrunoEntityRouteRef,
  },
  externalRoutes: {
    catalogIndex: catalogIndexRouteRef,
  },
});

export const BrunoDashboardPage = brunoPlugin.provide(
  createRoutableExtension({
    name: 'BrunoDashboardPage',
    component: () =>
      import('./components/BrunoDashboardPage').then(m => () => (
        <m.LegacyBrunoDashboardPage />
      )),
    mountPoint: brunoDashboardRouteRef,
  }),
);

export const AddBrunoEntityPage = brunoPlugin.provide(
  createRoutableExtension({
    name: 'AddBrunoEntityPage',
    component: () =>
      import('./components/AddBrunoEntityPage').then(m => () => (
        <m.LegacyAddBrunoEntityPage />
      )),
    mountPoint: addBrunoEntityRouteRef,
  }),
);

export const EntityBrunoCollectionsCard = brunoPlugin.provide(
  createComponentExtension({
    name: 'EntityBrunoCollectionsCard',
    component: {
      lazy: () =>
        import('./components/BrunoCard').then(m => () => <m.default />),
    },
  }),
);

export const EntityBrunoCollectionInfoCard = brunoPlugin.provide(
  createComponentExtension({
    name: 'EntityBrunoCollectionInfoCard',
    component: {
      lazy: () =>
        import('./components/BrunoCollectionInfoCard').then(m => () => (
          <m.default />
        )),
    },
  }),
);

export const EntityBrunoRelatedApisCard = brunoPlugin.provide(
  createComponentExtension({
    name: 'EntityBrunoRelatedApisCard',
    component: {
      lazy: () =>
        import('./components/RelatedApisCard').then(m => () => <m.default />),
    },
  }),
);

export const EntityBrunoCollectionContent = brunoPlugin.provide(
  createComponentExtension({
    name: 'EntityBrunoCollectionContent',
    component: {
      lazy: () =>
        import('./components/BrunoCollectionContent').then(m => () => (
          <m.default />
        )),
    },
  }),
);

export const EntityBrunoApiCollectionsContent = brunoPlugin.provide(
  createComponentExtension({
    name: 'EntityBrunoApiCollectionsContent',
    component: {
      lazy: () =>
        import('./components/ApiCollections').then(m => () => <m.default />),
    },
  }),
);

export const EntityBrunoEditCollectionDialog = brunoPlugin.provide(
  createComponentExtension({
    name: 'EntityBrunoEditCollectionDialog',
    component: {
      lazy: () =>
        import('./components/LegacyCollectionDialogs').then(
          m => m.EditCollectionDialogFromContext,
        ),
    },
  }),
);

export const EntityBrunoDeleteCollectionDialog = brunoPlugin.provide(
  createComponentExtension({
    name: 'EntityBrunoDeleteCollectionDialog',
    component: {
      lazy: () =>
        import('./components/LegacyCollectionDialogs').then(
          m => m.DeleteCollectionDialogFromContext,
        ),
    },
  }),
);
