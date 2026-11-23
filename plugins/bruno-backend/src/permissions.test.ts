import {
  brunoCollectionCreatePermission,
  brunoCollectionDeletePermission,
  brunoCollectionUpdatePermission,
  brunoPermissions,
} from './permissions';

describe('bruno backend permissions', () => {
  it('exposes every Bruno permission', () => {
    expect(brunoPermissions.map(p => p.name)).toEqual([
      'bruno.collection.create',
      'bruno.collection.delete',
      'bruno.collection.update',
    ]);
  });

  it.each([
    [brunoCollectionCreatePermission, 'bruno.collection.create'],
    [brunoCollectionDeletePermission, 'bruno.collection.delete'],
    [brunoCollectionUpdatePermission, 'bruno.collection.update'],
  ])('exposes %p', (permission, name) => {
    expect(permission.name).toBe(name);
  });
});
