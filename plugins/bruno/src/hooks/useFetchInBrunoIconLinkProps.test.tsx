import { MouseEvent } from 'react';
import { renderHook } from '@testing-library/react';
import { Entity } from '@backstage/catalog-model';
import useFetchInBrunoIconLinkProps from './useFetchInBrunoIconLinkProps';

let mockEntity: Entity;

jest.mock('@backstage/plugin-catalog-react', () => ({
  useEntity: () => ({ entity: mockEntity }),
}));

const collection = (url?: string): Entity => ({
  apiVersion: 'usebruno.com/v1alpha1',
  kind: 'Bruno',
  metadata: { name: 'orders' },
  spec: { type: 'bruno-collection', ...(url && { url }) },
});

describe('useFetchInBrunoIconLinkProps', () => {
  const open = jest.spyOn(window, 'open').mockImplementation(() => null);

  afterEach(() => open.mockClear());
  afterAll(() => open.mockRestore());

  it('opens the collection in Bruno without following the link', () => {
    mockEntity = collection('https://github.com/o/r/tree/main/orders');
    const { result } = renderHook(() => useFetchInBrunoIconLinkProps());
    const preventDefault = jest.fn();
    result.current.onClick?.({
      preventDefault,
    } as unknown as MouseEvent<HTMLAnchorElement>);
    expect(result.current).toMatchObject({
      label: 'Fetch in Bruno',
      disabled: false,
    });
    expect(preventDefault).toHaveBeenCalled();
    expect(open).toHaveBeenCalledWith(
      `https://fetch.usebruno.com/?url=${encodeURIComponent(
        'https://github.com/o/r',
      )}`,
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('is disabled without a source url', () => {
    mockEntity = collection();
    const { result } = renderHook(() => useFetchInBrunoIconLinkProps());
    expect(result.current.disabled).toBe(true);
  });
});
