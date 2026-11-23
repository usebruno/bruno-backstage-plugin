import { act, renderHook, waitFor } from '@testing-library/react';
import { ResponseError } from '@backstage/errors';
import useCatalogOptions, {
  OPTION_FIELDS,
  OPTION_LIMIT,
  SEARCH_DEBOUNCE_MS,
  SEARCH_FIELDS,
} from './useCatalogOptions';

const mockQueryEntities = jest.fn();
const mockCatalogApi = { queryEntities: mockQueryEntities };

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

jest.mock('@backstage/frontend-plugin-api', () => ({
  ...jest.requireActual('../components/testUtils').frontendPluginApiMock(),
  useApi: () => mockCatalogApi,
}));

const orders = { kind: 'API', metadata: { name: 'orders' } };
const payments = { kind: 'API', metadata: { name: 'payments' } };

const baseRequest = {
  filter: { kind: ['API'] },
  fields: OPTION_FIELDS,
  orderFields: { field: 'metadata.name', order: 'asc' },
  limit: OPTION_LIMIT,
  totalItems: 'exclude',
};

describe('useCatalogOptions', () => {
  afterEach(() => {
    mockQueryEntities.mockReset();
    jest.useRealTimers();
  });

  it('loads the first page of the kind without a search term', async () => {
    mockQueryEntities.mockResolvedValue({ items: [orders] });
    const { result } = renderHook(() => useCatalogOptions(['API'], ''));
    expect(result.current).toEqual({ entities: [], loading: true });
    await waitFor(() =>
      expect(result.current).toEqual({ entities: [orders], loading: false }),
    );
    expect(mockQueryEntities).toHaveBeenCalledWith(baseRequest);
  });

  it('searches names and titles on the server after a pause', async () => {
    jest.useFakeTimers();
    mockQueryEntities.mockResolvedValue({ items: [payments] });
    renderHook(() => useCatalogOptions(['API'], ' pay '));
    act(() => jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1));
    expect(mockQueryEntities).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1));
    expect(mockQueryEntities).toHaveBeenCalledWith({
      ...baseRequest,
      fullTextFilter: { term: 'pay', fields: SEARCH_FIELDS },
    });
  });

  it('only searches for the last term typed', () => {
    jest.useFakeTimers();
    mockQueryEntities.mockResolvedValue({ items: [] });
    const { rerender } = renderHook(
      ({ term }) => useCatalogOptions(['API'], term),
      {
        initialProps: { term: 'p' },
      },
    );
    rerender({ term: 'pa' });
    rerender({ term: 'pay' });
    act(() => jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS));
    expect(mockQueryEntities).toHaveBeenCalledTimes(1);
    expect(mockQueryEntities.mock.calls[0][0].fullTextFilter.term).toBe('pay');
  });

  it('keeps the previous results while a new search loads', async () => {
    mockQueryEntities.mockResolvedValueOnce({ items: [orders] });
    const { result, rerender } = renderHook(
      ({ term }) => useCatalogOptions(['API'], term),
      { initialProps: { term: '' } },
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    mockQueryEntities.mockReturnValueOnce(new Promise(() => {}));
    rerender({ term: 'pay' });
    expect(result.current).toEqual({ entities: [orders], loading: true });
  });

  it('ignores a response for a term that has since changed', async () => {
    let resolveFirst: (value: unknown) => void = () => {};
    mockQueryEntities
      .mockReturnValueOnce(new Promise(r => (resolveFirst = r)))
      .mockResolvedValueOnce({ items: [payments] });
    const { result, rerender } = renderHook(
      ({ term }) => useCatalogOptions(['API'], term),
      { initialProps: { term: '' } },
    );
    await waitFor(() => expect(mockQueryEntities).toHaveBeenCalledTimes(1));
    rerender({ term: 'pay' });
    await waitFor(() =>
      expect(result.current).toEqual({ entities: [payments], loading: false }),
    );
    await act(async () => resolveFirst({ items: [orders] }));
    expect(result.current.entities).toEqual([payments]);
  });

  it('reports a failed load and keeps the previous results', async () => {
    mockQueryEntities
      .mockResolvedValueOnce({ items: [orders] })
      .mockRejectedValueOnce(new Error('Forbidden'));
    const { result, rerender } = renderHook(
      ({ term }) => useCatalogOptions(['Group', 'User'], term),
      { initialProps: { term: '' } },
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    rerender({ term: 'team' });
    await waitFor(() =>
      expect(result.current).toEqual({
        entities: [orders],
        loading: false,
        error: 'Forbidden',
      }),
    );
  });

  it('surfaces the server message of a ResponseError', async () => {
    mockQueryEntities.mockRejectedValue(await responseError());
    const { result } = renderHook(() => useCatalogOptions(['API'], ''));
    await waitFor(() =>
      expect(result.current).toEqual({
        entities: [],
        loading: false,
        error: 'Server says no.',
      }),
    );
  });

  it('queries several kinds at once', async () => {
    mockQueryEntities.mockResolvedValue({ items: [] });
    renderHook(() => useCatalogOptions(['Group', 'User'], ''));
    await waitFor(() =>
      expect(mockQueryEntities).toHaveBeenCalledWith({
        ...baseRequest,
        filter: { kind: ['Group', 'User'] },
      }),
    );
  });

  it('does not refetch when the kinds are passed as a new array', async () => {
    mockQueryEntities.mockResolvedValue({ items: [] });
    const { rerender } = renderHook(() => useCatalogOptions(['API'], ''));
    await waitFor(() => expect(mockQueryEntities).toHaveBeenCalledTimes(1));
    rerender();
    await act(async () => {});
    expect(mockQueryEntities).toHaveBeenCalledTimes(1);
  });
});
