import { act, renderHook } from '@testing-library/react';
import useOpenInBruno from './useOpenInBruno';

describe('useOpenInBruno', () => {
  const open = jest.spyOn(window, 'open').mockImplementation(() => null);

  afterEach(() => open.mockClear());
  afterAll(() => open.mockRestore());

  it('opens the Bruno deep link in a new tab', () => {
    const { result } = renderHook(() =>
      useOpenInBruno('https://github.com/o/r/tree/main/api'),
    );
    act(() => result.current.openDeepLink());
    expect(open).toHaveBeenCalledWith(
      `https://fetch.usebruno.com/?url=${encodeURIComponent(
        'https://github.com/o/r',
      )}`,
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('does nothing without a source url', () => {
    const { result } = renderHook(() => useOpenInBruno(undefined));
    act(() => result.current.openDeepLink());
    expect(open).not.toHaveBeenCalled();
  });
});
