import { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { TestApiProvider } from '@backstage/frontend-test-utils';
import { ResponseError } from '@backstage/errors';
import { CollectionManifest } from '@usebruno/backstage-plugin-bruno-common';
import { brunoApiRef } from '../api/BrunoApi';
import useCollectionProbe from './useCollectionProbe';

const URL = 'https://github.com/o/r/tree/main/orders';
const OTHER_URL = 'https://github.com/o/other';

const manifest: CollectionManifest = {
  format: 'bru',
  manifestPath: 'bruno.json',
  rootPrefix: '',
  name: 'orders',
  title: 'Orders',
};

const probeCollection = jest.fn();

const responseError = () =>
  ResponseError.fromResponse(
    new Response(
      JSON.stringify({
        error: { name: 'NotAllowedError', message: 'Server says no.' },
        request: { method: 'GET', url: '/' },
        response: { statusCode: 403 },
      }),
      { status: 403, headers: { 'Content-Type': 'application/json' } },
    ),
  );

const wrapper = ({ children }: { children: ReactNode }) => (
  <TestApiProvider apis={[[brunoApiRef, { probeCollection } as any]]}>
    {children}
  </TestApiProvider>
);

const renderProbe = () => renderHook(() => useCollectionProbe(), { wrapper });

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe('useCollectionProbe', () => {
  afterEach(() => probeCollection.mockReset());

  it('sets empty for a blank url without calling the API', () => {
    const { result } = renderProbe();
    act(() => result.current.initiateUrlProbe('   '));
    expect(result.current.probe).toEqual({ status: 'empty' });
    expect(probeCollection).not.toHaveBeenCalled();
  });

  it.each([
    ['not-a-url', 'Enter a valid URL.'],
    [
      'https://example.com/o/r',
      'Enter a GitHub, GitLab, or Bitbucket repository URL.',
    ],
    [
      'https://github.com/o/r/blob/main/bruno.json',
      'Enter a repository URL, not a file (/blob/) URL.',
    ],
  ])('marks %s invalid with the validation message', (url, message) => {
    const { result } = renderProbe();
    act(() => result.current.initiateUrlProbe(url));
    expect(result.current.probe).toEqual({ status: 'invalid', message });
    expect(probeCollection).not.toHaveBeenCalled();
  });

  it('probes the trimmed url and maps a found response', async () => {
    probeCollection.mockResolvedValue({ found: true, manifest });
    const { result } = renderProbe();
    act(() => result.current.initiateUrlProbe(`  ${URL}  `));
    expect(result.current.probe).toEqual({ status: 'probing' });
    expect(probeCollection).toHaveBeenCalledWith(URL);
    await waitFor(() =>
      expect(result.current.probe).toEqual({ status: 'found', manifest }),
    );
  });

  it('maps a no-manifest response', async () => {
    probeCollection.mockResolvedValue({ found: false, reason: 'no-manifest' });
    const { result } = renderProbe();
    act(() => result.current.initiateUrlProbe(URL));
    await waitFor(() =>
      expect(result.current.probe).toEqual({ status: 'no-manifest' }),
    );
  });

  it('maps an unreadable response', async () => {
    probeCollection.mockResolvedValue({
      found: false,
      reason: 'unreadable',
      message: 'Repository not found',
    });
    const { result } = renderProbe();
    act(() => result.current.initiateUrlProbe(URL));
    await waitFor(() =>
      expect(result.current.probe).toEqual({
        status: 'unreadable',
        message: 'Repository not found',
      }),
    );
  });

  it.each([
    [new Error('Network down'), 'Network down'],
    ['plain failure', 'plain failure'],
  ])('maps a rejection to unreadable (%p)', async (error, message) => {
    probeCollection.mockRejectedValue(error);
    const { result } = renderProbe();
    act(() => result.current.initiateUrlProbe(URL));
    await waitFor(() =>
      expect(result.current.probe).toEqual({ status: 'unreadable', message }),
    );
  });

  it('surfaces the server message of a ResponseError', async () => {
    probeCollection.mockRejectedValue(await responseError());
    const { result } = renderProbe();
    act(() => result.current.initiateUrlProbe(URL));
    await waitFor(() =>
      expect(result.current.probe).toEqual({
        status: 'unreadable',
        message: 'Server says no.',
      }),
    );
  });

  it('ignores a stale response after a newer probe', async () => {
    const first = deferred<unknown>();
    probeCollection
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce({ found: false, reason: 'no-manifest' });
    const { result } = renderProbe();
    act(() => result.current.initiateUrlProbe(URL));
    act(() => result.current.initiateUrlProbe(OTHER_URL));
    await waitFor(() =>
      expect(result.current.probe).toEqual({ status: 'no-manifest' }),
    );
    await act(async () => first.resolve({ found: true, manifest }));
    expect(result.current.probe).toEqual({ status: 'no-manifest' });
  });

  it('ignores a stale rejection after reset', async () => {
    const pending = deferred<unknown>();
    probeCollection.mockReturnValue(pending.promise);
    const { result } = renderProbe();
    act(() => result.current.initiateUrlProbe(URL));
    act(() => result.current.reset());
    expect(result.current.probe).toEqual({ status: 'empty' });
    await act(async () => pending.reject(new Error('late')));
    expect(result.current.probe).toEqual({ status: 'empty' });
  });
});
