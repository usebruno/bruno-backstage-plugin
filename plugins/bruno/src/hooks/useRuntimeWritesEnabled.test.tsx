import { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import { configApiRef } from '@backstage/frontend-plugin-api';
import { TestApiProvider, mockApis } from '@backstage/frontend-test-utils';
import { useRuntimeWritesEnabled } from './useRuntimeWritesEnabled';

const renderWith = (apis: any[]) =>
  renderHook(() => useRuntimeWritesEnabled(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <TestApiProvider apis={apis as any}>{children}</TestApiProvider>
    ),
  }).result.current;

const withConfig = (data: object) => [
  [configApiRef, mockApis.config({ data })],
];

describe('useRuntimeWritesEnabled', () => {
  it('reads bruno.allowRuntimeWrites', () => {
    expect(
      renderWith(withConfig({ bruno: { allowRuntimeWrites: true } })),
    ).toBe(true);
    expect(
      renderWith(withConfig({ bruno: { allowRuntimeWrites: false } })),
    ).toBe(false);
  });

  it('is false when the flag is unset', () => {
    expect(renderWith(withConfig({}))).toBe(false);
  });

  it('is false without a config API', () => {
    expect(renderWith([])).toBe(false);
  });
});
