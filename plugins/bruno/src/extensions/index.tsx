import { EntityCardBlueprint } from '@backstage/plugin-catalog-react/alpha';
import { isApiEntity, isBrunoEntity } from './utils';
import {
  ExtensionDefinition,
  PageBlueprint,
} from '@backstage/frontend-plugin-api';
import { BrunoIconMono } from '../components/BrunoLogo';
import { brunoDashbaordRouteRef } from '../routes';

export const brunoCardExtension: ExtensionDefinition = EntityCardBlueprint.make(
  {
    name: 'collections',
    params: {
      type: 'content',
      filter: isApiEntity,
      loader: () => import('../components/BrunoCard').then(m => <m.default />),
    },
  },
);

export const relatedApisCardExtension: ExtensionDefinition =
  EntityCardBlueprint.make({
    name: 'bruno-collection-related-apis',
    params: {
      type: 'content',
      filter: isBrunoEntity,
      loader: () =>
        import('../components/RelatedApisCard').then(m => <m.default />),
    },
  });

export const brunoDashboardPage: ExtensionDefinition = PageBlueprint.make({
  name: 'bruno-dashboard-page',
  params: {
    path: '/bruno',
    routeRef: brunoDashbaordRouteRef,
    title: 'Bruno',
    icon: <BrunoIconMono fontSize="inherit" />,
    loader: () =>
      import('../components/BrunoDashboardPage').then(m => <m.default />),
  },
});
