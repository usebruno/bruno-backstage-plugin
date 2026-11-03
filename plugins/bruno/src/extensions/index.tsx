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
import EditIcon from '@material-ui/icons/Edit';
import DeleteBinIcon from '../components/DeleteBinIcon';
import { BrunoKindIcon } from '../components/BrunoLogo';
import useOpenInBrunoIconLinkProps from '../hooks/useOpenInBrunoIconLinkProps';
import useEditUiCollection from '../hooks/useEditUiCollection';
import useDeleteUiCollection from '../hooks/useDeleteUiCollection';
import { addBrunoEntityRouteRef, brunoDashboardRouteRef } from '../routes';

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

export const collectionInfoCardExtension: ExtensionDefinition =
  EntityCardBlueprint.make({
    name: 'collection-info',
    params: {
      type: 'content',
      filter: isBrunoEntity,
      loader: () =>
        import('../components/BrunoCollectionInfoCard').then(m => (
          <m.default />
        )),
    },
  });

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

export const brunoCollectionContent: ExtensionDefinition =
  EntityContentBlueprint.make({
    name: 'collection',
    params: {
      path: '/collection',
      title: 'Collection',
      filter: isBrunoEntity,
      loader: () =>
        import('../components/BrunoCollectionContent').then(m => <m.default />),
    },
  });

export const apiCollectionsContent: ExtensionDefinition =
  EntityContentBlueprint.make({
    name: 'api-collection',
    params: {
      path: '/collection',
      title: 'Collection',
      filter: isApiEntity,
      loader: () =>
        import('../components/ApiCollections').then(m => <m.default />),
    },
  });

export const brunoDashboardPage: ExtensionDefinition = PageBlueprint.make({
  name: 'bruno-dashboard-page',
  params: {
    path: '/bruno',
    routeRef: brunoDashboardRouteRef,
    title: 'Bruno',
    icon: <BrunoKindIcon fontSize="inherit" />,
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

export const openInBrunoIconLink: ExtensionDefinition =
  EntityIconLinkBlueprint.make({
    name: 'open-in-bruno',
    params: {
      filter: isBrunoEntity,
      useProps: useOpenInBrunoIconLinkProps,
    },
  });

export const editUiCollectionMenuItem: ExtensionDefinition =
  EntityContextMenuItemBlueprint.make({
    name: 'edit-ui-collection',
    params: {
      icon: <EditIcon style={{ width: 16, height: 16 }} />,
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
