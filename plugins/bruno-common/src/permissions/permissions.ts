import { createPermission } from '@backstage/plugin-permission-common';

export const RESOURCE_TYPE_CATALOG_ENTITY = 'catalog-entity';

export const catalogEntityReadPermission = createPermission({
  name: 'catalog.entity.read',
  attributes: { action: 'read' },
  resourceType: RESOURCE_TYPE_CATALOG_ENTITY,
});

export const brunoCollectionCreatePermission = createPermission({
  name: 'bruno.collection.create',
  attributes: { action: 'create' },
});

export const brunoCollectionDeletePermission = createPermission({
  name: 'bruno.collection.delete',
  attributes: { action: 'delete' },
  resourceType: RESOURCE_TYPE_CATALOG_ENTITY,
});

export const brunoCollectionUpdatePermission = createPermission({
  name: 'bruno.collection.update',
  attributes: { action: 'update' },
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
  brunoCollectionUpdatePermission,
  brunoLinkCreatePermission,
  brunoLinkDeletePermission,
];
