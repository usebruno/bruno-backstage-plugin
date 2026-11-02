import { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import useFullScreenCollection from './useFullScreenCollection';

const payments = {
  apiVersion: 'usebruno.com/v1alpha1',
  kind: 'Bruno',
  metadata: { name: 'payments', namespace: 'team-a' },
};

const renderFullScreen = (initialEntries: string[]) =>
  renderHook(
    () => ({
      ...useFullScreenCollection(),
      location: useLocation(),
      navigate: useNavigate(),
    }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <MemoryRouter
          initialEntries={initialEntries}
          initialIndex={initialEntries.length - 1}
        >
          {children}
        </MemoryRouter>
      ),
    },
  );

const url = (location: { pathname: string; search: string }) =>
  `${location.pathname}${location.search}`;

describe('useFullScreenCollection', () => {
  it('reports no full screen collection without the url param', () => {
    const { result } = renderFullScreen(['/catalog/team-a/bruno/payments']);

    expect(result.current.fullScreenRef).toBeUndefined();
  });

  it('reads the full screen collection from the url', () => {
    const { result } = renderFullScreen([
      '/catalog/team-a/bruno/payments?fullscreen-collection=bruno%3Ateam-a%2Fpayments',
    ]);

    expect(result.current.fullScreenRef).toBe('bruno:team-a/payments');
  });

  it('opens by pushing a history entry that keeps other params', () => {
    const { result } = renderFullScreen(['/catalog/team-a/bruno/payments?x=1']);

    act(() => result.current.open(payments));

    expect(url(result.current.location)).toBe(
      '/catalog/team-a/bruno/payments?x=1&fullscreen-collection=bruno%3Ateam-a%2Fpayments',
    );
    expect(result.current.fullScreenRef).toBe('bruno:team-a/payments');

    act(() => result.current.navigate(-1));

    expect(url(result.current.location)).toBe(
      '/catalog/team-a/bruno/payments?x=1',
    );
  });

  it('closes by going back when it was opened in the app', () => {
    const { result } = renderFullScreen([
      '/somewhere-else',
      '/catalog/team-a/bruno/payments',
    ]);

    act(() => result.current.open(payments));
    act(() => result.current.close());

    expect(url(result.current.location)).toBe('/catalog/team-a/bruno/payments');
    expect(result.current.fullScreenRef).toBeUndefined();

    act(() => result.current.navigate(-1));

    expect(url(result.current.location)).toBe('/somewhere-else');
  });

  it('closes a shared link by replacing the entry without the param', () => {
    const { result } = renderFullScreen([
      '/somewhere-else',
      '/catalog/team-a/bruno/payments?x=1&fullscreen-collection=bruno%3Ateam-a%2Fpayments',
    ]);

    act(() => result.current.close());

    expect(url(result.current.location)).toBe(
      '/catalog/team-a/bruno/payments?x=1',
    );

    act(() => result.current.navigate(-1));

    expect(url(result.current.location)).toBe('/somewhere-else');
  });
});
