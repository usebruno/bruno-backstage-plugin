import {
  brunoCollectionCreatePermission,
  brunoCollectionDeletePermission,
  brunoCollectionUpdatePermission,
  brunoLinkCreatePermission,
  brunoLinkDeletePermission,
  brunoPermissions,
  catalogEntityReadPermission,
} from './permissions';

describe('bruno permissions', () => {
  it('defines a basic permission for adding collections', () => {
    expect(brunoCollectionCreatePermission).toEqual({
      type: 'basic',
      name: 'bruno.collection.create',
      attributes: { action: 'create' },
    });
  });

  it.each([
    [brunoCollectionDeletePermission, 'bruno.collection.delete', 'delete'],
    [brunoCollectionUpdatePermission, 'bruno.collection.update', 'update'],
    [brunoLinkCreatePermission, 'bruno.link.create', 'create'],
    [brunoLinkDeletePermission, 'bruno.link.delete', 'delete'],
  ])('scopes %p to catalog entities', (permission, name, action) => {
    expect(permission).toEqual({
      type: 'resource',
      name,
      attributes: { action },
      resourceType: 'catalog-entity',
    });
  });

  it('mirrors the catalog entity read permission', () => {
    expect(catalogEntityReadPermission).toEqual({
      type: 'resource',
      name: 'catalog.entity.read',
      attributes: { action: 'read' },
      resourceType: 'catalog-entity',
    });
  });

  it('lists every permission', () => {
    expect(brunoPermissions.map(p => p.name)).toEqual([
      'bruno.collection.create',
      'bruno.collection.delete',
      'bruno.collection.update',
      'bruno.link.create',
      'bruno.link.delete',
    ]);
  });
});
