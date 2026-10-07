import { EntityCardBlueprint } from '@backstage/plugin-catalog-react/alpha';
import { isApiEntity, isBrunoEntity } from './utils';
import {
  ExtensionDefinition,
  PageBlueprint,
} from '@backstage/frontend-plugin-api';
import { BrunoIcon } from '../components/BrunoLogo';
import { rootRouteRef } from '../routes';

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

export const brunoCollectionsPage: ExtensionDefinition = PageBlueprint.make({
  params: {
    path: '/bruno',
    routeRef: rootRouteRef,
    title: 'Bruno Collections',
    icon: <BrunoIcon fontSize="inherit" />,
    loader: () =>
      import('../components/BrunoCollectionsPage').then(m => <m.default />),
  },
});
