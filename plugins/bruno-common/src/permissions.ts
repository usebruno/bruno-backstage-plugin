import { createPermission } from '@backstage/plugin-permission-common';
import { RESOURCE_TYPE_CATALOG_ENTITY } from '@backstage/plugin-catalog-common/alpha';

export const brunoCollectionCreatePermission = createPermission({
  name: 'bruno.collection.create',
  attributes: { action: 'create' },
});

export const brunoCollectionDeletePermission = createPermission({
  name: 'bruno.collection.delete',
  attributes: { action: 'delete' },
  resourceType: RESOURCE_TYPE_CATALOG_ENTITY,
});

export const brunoLinkCreatePermission = createPermission({
  name: 'bruno.link.create',
  attributes: { action: 'create' },
  resourceType: RESOURCE_TYPE_CATALOG_ENTITY,
});

export const brunoLinkDeletePermission = createPermission({
  name: 'bruno.link.delete',
  attributes: { action: 'delete' },
  resourceType: RESOURCE_TYPE_CATALOG_ENTITY,
});

export const brunoPermissions = [
  brunoCollectionCreatePermission,
  brunoCollectionDeletePermission,
  brunoLinkCreatePermission,
  brunoLinkDeletePermission,
];
