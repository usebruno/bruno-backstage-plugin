import { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import { configApiRef } from '@backstage/frontend-plugin-api';
import { TestApiProvider, mockApis } from '@backstage/frontend-test-utils';
import useCatalogFilename from './useCatalogFilename';

const renderWith = (data: object) =>
  renderHook(() => useCatalogFilename(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <TestApiProvider apis={[[configApiRef, mockApis.config({ data })]]}>
        {children}
      </TestApiProvider>
    ),
  }).result.current;

describe('useCatalogFilename', () => {
  it('reads catalog.import.entityFilename', () => {
    expect(
      renderWith({ catalog: { import: { entityFilename: 'bruno.yaml' } } }),
    ).toBe('bruno.yaml');
  });

  it('defaults to catalog-info.yaml', () => {
    expect(renderWith({})).toBe('catalog-info.yaml');
  });
});
