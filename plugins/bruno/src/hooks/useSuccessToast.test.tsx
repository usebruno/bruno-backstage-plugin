import { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import { alertApiRef, toastApiRef } from '@backstage/frontend-plugin-api';
import { TestApiProvider } from '@backstage/frontend-test-utils';
import useSuccessToast from './useSuccessToast';

const renderWith = (apis: any[]) =>
  renderHook(() => useSuccessToast(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <TestApiProvider apis={apis as any}>{children}</TestApiProvider>
    ),
  }).result.current;

const toast = { title: 'Saved orders', description: 'Changes are live.' };

describe('useSuccessToast', () => {
  it('posts a success toast through the toast API', () => {
    const toastApi = { post: jest.fn() };
    const alertApi = { post: jest.fn() };
    renderWith([
      [toastApiRef, toastApi],
      [alertApiRef, alertApi],
    ])(toast);
    expect(toastApi.post).toHaveBeenCalledWith({
      ...toast,
      status: 'success',
      timeout: 5000,
    });
    expect(alertApi.post).not.toHaveBeenCalled();
  });

  it('falls back to a transient alert without a toast API', () => {
    const alertApi = { post: jest.fn() };
    renderWith([[alertApiRef, alertApi]])(toast);
    expect(alertApi.post).toHaveBeenCalledWith({
      message: toast.title,
      severity: 'success',
      display: 'transient',
    });
  });

  it('does nothing without either API', () => {
    expect(() => renderWith([])(toast)).not.toThrow();
  });
});
