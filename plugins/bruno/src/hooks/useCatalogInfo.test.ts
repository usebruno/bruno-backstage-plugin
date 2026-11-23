import { renderHook } from '@testing-library/react';
import { parse } from 'yaml';
import { makeEntity } from '../components/testUtils';
import useCatalogInfo from './useCatalogInfo';

const URL = 'https://github.com/o/r/tree/main/orders';

describe('useCatalogInfo', () => {
  it('builds the refs and the descriptor YAML', () => {
    const { result } = renderHook(() =>
      useCatalogInfo(
        {
          name: 'orders',
          title: 'Orders',
          owner: makeEntity('Group', { name: 'team-a' }),
          partOf: [
            makeEntity('API', { name: 'orders-api' }),
            makeEntity('API', { name: 'billing', namespace: 'finance' }),
          ],
        },
        URL,
      ),
    );

    expect(result.current.ownerRef).toBe('group:default/team-a');
    expect(result.current.partOfRefs).toEqual([
      'api:default/orders-api',
      'api:finance/billing',
    ]);
    expect(parse(result.current.yaml)).toEqual({
      apiVersion: 'usebruno.com/v1alpha1',
      kind: 'Bruno',
      metadata: { name: 'orders', title: 'Orders' },
      spec: {
        type: 'collection',
        url: URL,
        owner: 'group:default/team-a',
        partOf: ['api:default/orders-api', 'api:finance/billing'],
      },
    });
  });

  it('omits the owner, partOf and url when unset', () => {
    const { result } = renderHook(() =>
      useCatalogInfo({
        name: 'orders',
        title: 'Orders',
        owner: null,
        partOf: [],
      }),
    );

    expect(result.current.ownerRef).toBeUndefined();
    expect(result.current.partOfRefs).toEqual([]);
    expect(parse(result.current.yaml).spec).toEqual({ type: 'collection' });
  });

  it('keeps the partOf refs stable across renders', () => {
    const details = {
      name: 'orders',
      title: 'Orders',
      owner: null,
      partOf: [makeEntity('API', { name: 'orders-api' })],
    };
    const { result, rerender } = renderHook(() => useCatalogInfo(details, URL));
    const first = result.current.partOfRefs;
    rerender();
    expect(result.current.partOfRefs).toBe(first);
  });
});
