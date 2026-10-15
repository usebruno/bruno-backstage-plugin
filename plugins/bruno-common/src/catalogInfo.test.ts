import { buildBrunoEntity, toCatalogInfoYaml } from './catalogInfo';

describe('buildBrunoEntity', () => {
  it('builds a Bruno entity with owner and partOf', () => {
    expect(
      buildBrunoEntity({
        name: ' orders ',
        title: ' Orders ',
        owner: 'group:default/team',
        partOf: ['api:default/orders'],
      }),
    ).toEqual({
      apiVersion: 'usebruno.com/v1alpha1',
      kind: 'Bruno',
      metadata: { name: 'orders', title: 'Orders' },
      spec: {
        type: 'bruno-collection',
        owner: 'group:default/team',
        partOf: ['api:default/orders'],
      },
    });
  });

  it('includes the collection url when given', () => {
    expect(
      buildBrunoEntity({
        name: 'orders',
        title: 'Orders',
        partOf: [],
        url: 'https://github.com/o/r/tree/main/orders',
      }).spec,
    ).toEqual({
      type: 'bruno-collection',
      url: 'https://github.com/o/r/tree/main/orders',
    });
  });

  it('omits an empty title, a missing owner and an empty partOf', () => {
    expect(
      buildBrunoEntity({ name: 'orders', title: ' ', partOf: [] }),
    ).toEqual({
      apiVersion: 'usebruno.com/v1alpha1',
      kind: 'Bruno',
      metadata: { name: 'orders' },
      spec: { type: 'bruno-collection' },
    });
  });
});

describe('toCatalogInfoYaml', () => {
  it('serialises the entity without wrapping long lines', () => {
    const yaml = toCatalogInfoYaml(
      buildBrunoEntity({ name: 'orders', title: 'x'.repeat(120), partOf: [] }),
    );
    expect(yaml).toContain(`title: ${'x'.repeat(120)}\n`);
    expect(yaml.startsWith('apiVersion: usebruno.com/v1alpha1\n')).toBe(true);
  });
});
