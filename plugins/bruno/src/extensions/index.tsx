import {
  EntityCardBlueprint,
  EntityContentBlueprint,
  EntityContextMenuItemBlueprint,
  EntityIconLinkBlueprint,
} from '@backstage/plugin-catalog-react/alpha';
import { isApiEntity, isBrunoEntity, isUiBrunoEntity } from './utils';
import {
  ExtensionDefinition,
  PageBlueprint,
} from '@backstage/frontend-plugin-api';
import DeleteBinIcon from '../components/DeleteBinIcon';
import { BrunoIconMono } from '../components/BrunoLogo';
import useFetchInBrunoIconLinkProps from '../hooks/useFetchInBrunoIconLinkProps';
import useEditUiCollection from '../hooks/useEditUiCollection';
import useDeleteUiCollection from '../hooks/useDeleteUiCollection';
import { addBrunoEntityRouteRef, brunoDashbaordRouteRef } from '../routes';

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

export const collectionDocsContent: ExtensionDefinition =
  EntityContentBlueprint.make({
    name: 'collection-docs',
    params: {
      path: '/collection-docs',
      title: 'API Docs',
      filter: isBrunoEntity,
      loader: () => import('../components/ApiDocs').then(m => <m.default />),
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

export const addBrunoEntityPage = PageBlueprint.make({
  name: 'add-bruno-entity-page',
  params: {
    path: '/bruno/add',
    routeRef: addBrunoEntityRouteRef,
    title: 'Add Bruno Collection',
    noHeader: true,
    loader: () =>
      import('../components/AddBrunoEntityPage').then(m => <m.default />),
  },
});

export const fetchInBrunoIconLink: ExtensionDefinition =
  EntityIconLinkBlueprint.make({
    name: 'fetch-in-bruno',
    params: {
      filter: isBrunoEntity,
      useProps: useFetchInBrunoIconLinkProps,
    },
  });

export const editUiCollectionMenuItem: ExtensionDefinition =
  EntityIconLinkBlueprint.make({
    name: 'edit-ui-collection',
    params: {
      filter: isUiBrunoEntity,
      useProps: useEditUiCollection,
    },
  });

export const deleteUiCollectionMenuItem: ExtensionDefinition =
  EntityContextMenuItemBlueprint.make({
    name: 'delete-ui-collection',
    params: {
      icon: <DeleteBinIcon style={{ width: 16, height: 16 }} />,
      filter: isUiBrunoEntity,
      useProps: useDeleteUiCollection,
    },
  });
