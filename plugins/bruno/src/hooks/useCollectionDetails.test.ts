import { act, renderHook } from '@testing-library/react';
import { Entity } from '@backstage/catalog-model';
import { CollectionManifest } from '@usebruno/backstage-plugin-bruno-common';
import useCollectionDetails from './useCollectionDetails';

const URL = 'https://github.com/o/r/tree/main/collections/orders';

const manifest = (name?: string, title?: string): CollectionManifest => ({
  format: 'bru',
  manifestPath: 'bruno.json',
  rootPrefix: '',
  ...(name !== undefined && { name }),
  ...(title !== undefined && { title }),
});

const api: Entity = {
  apiVersion: 'backstage.io/v1alpha1',
  kind: 'API',
  metadata: { name: 'orders' },
};

const render = (initial: CollectionManifest | null) =>
  renderHook(({ m, u }) => useCollectionDetails(m, u), {
    initialProps: { m: initial, u: initial ? URL : null },
  });

describe('useCollectionDetails', () => {
  it('starts empty without a manifest', () => {
    const { result } = render(null);
    expect(result.current).toMatchObject({
      name: '',
      title: '',
      partOf: [],
      owner: null,
    });
  });

  it('seeds the name and title from the manifest', () => {
    const { result } = render(manifest('orders-api', '  Orders API  '));
    expect(result.current.name).toBe('orders-api');
    expect(result.current.title).toBe('Orders API');
  });

  it.each([
    ['no name', undefined],
    ['an empty name', ''],
  ])(
    'falls back to a default name and an empty title for %s',
    (_label, name) => {
      const { result } = render(manifest(name));
      expect(result.current.name).toBe('bruno-collection');
      expect(result.current.title).toBe('');
    },
  );

  it('applies edits', () => {
    const { result } = render(manifest('orders'));
    act(() => {
      result.current.setName('orders-v2');
      result.current.setTitle('Orders v2');
    });
    expect(result.current.name).toBe('orders-v2');
    expect(result.current.title).toBe('Orders v2');
  });

  it('re-seeds the name and title from a new manifest', () => {
    const { result, rerender } = render(manifest('first', 'First'));
    act(() => result.current.setTitle('Custom title'));
    rerender({ m: manifest('second', 'Second'), u: URL });
    expect(result.current.name).toBe('second');
    expect(result.current.title).toBe('Second');
  });

  it('stores the selected APIs and owner', () => {
    const { result } = render(manifest('orders'));
    act(() => {
      result.current.setPartOf([api]);
      result.current.setOwner(api);
    });
    expect(result.current.partOf).toEqual([api]);
    expect(result.current.owner).toBe(api);
  });

  it('resets every field', () => {
    const { result } = render(manifest('orders'));
    act(() => {
      result.current.setPartOf([api]);
      result.current.setOwner(api);
      result.current.reset();
    });
    expect(result.current).toMatchObject({
      name: '',
      title: '',
      partOf: [],
      owner: null,
    });
  });
});
