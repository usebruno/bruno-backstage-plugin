import { act, renderHook } from '@testing-library/react';
import useContentAreaBounds from './useContentAreaBounds';

class MockResizeObserver {
  static instances: MockResizeObserver[] = [];
  observed: Element[] = [];
  disconnected = false;
  constructor(readonly callback: () => void) {
    MockResizeObserver.instances.push(this);
  }
  observe(element: Element) {
    this.observed.push(element);
  }
  disconnect() {
    this.disconnected = true;
  }
}

const mountInMain = (rect: { left: number; right: number }) => {
  const main = document.createElement('main');
  const node = document.createElement('div');
  main.appendChild(node);
  document.body.appendChild(main);
  jest.spyOn(main, 'getBoundingClientRect').mockReturnValue(rect as DOMRect);
  return { main, ref: { current: node } };
};

describe('useContentAreaBounds', () => {
  const originalResizeObserver = window.ResizeObserver;

  beforeEach(() => {
    document.body.innerHTML = '';
    MockResizeObserver.instances = [];
    Object.defineProperty(document.documentElement, 'clientWidth', {
      configurable: true,
      value: 1200,
    });
  });

  afterEach(() => {
    window.ResizeObserver = originalResizeObserver;
  });

  it('measures nothing while inactive', () => {
    const { ref } = mountInMain({ left: 72, right: 1000 });

    const { result } = renderHook(() => useContentAreaBounds(ref, false));

    expect(result.current).toBeUndefined();
  });

  it('measures the enclosing main element when active', () => {
    const { ref } = mountInMain({ left: 72, right: 1000 });

    const { result } = renderHook(() => useContentAreaBounds(ref, true));

    expect(result.current).toEqual({ left: 72, right: 200 });
  });

  it('falls back to the document body without a main element', () => {
    const node = document.createElement('div');
    document.body.appendChild(node);
    jest
      .spyOn(document.body, 'getBoundingClientRect')
      .mockReturnValue({ left: 0, right: 1200 } as DOMRect);

    const ref = { current: node };

    const { result } = renderHook(() => useContentAreaBounds(ref, true));

    expect(result.current).toEqual({ left: 0, right: 0 });
  });

  it('never reports a negative right offset', () => {
    const { ref } = mountInMain({ left: 0, right: 1300 });

    const { result } = renderHook(() => useContentAreaBounds(ref, true));

    expect(result.current).toEqual({ left: 0, right: 0 });
  });

  it('re-measures when the window resizes', () => {
    const { main, ref } = mountInMain({ left: 224, right: 1000 });
    const { result } = renderHook(() => useContentAreaBounds(ref, true));

    jest
      .spyOn(main, 'getBoundingClientRect')
      .mockReturnValue({ left: 72, right: 1000 } as DOMRect);
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });

    expect(result.current).toEqual({ left: 72, right: 200 });
  });

  it('follows the main element as it resizes and stops when inactive', () => {
    window.ResizeObserver = MockResizeObserver as any;
    const { main, ref } = mountInMain({ left: 224, right: 1000 });
    const { result, rerender } = renderHook(
      ({ active }) => useContentAreaBounds(ref, active),
      { initialProps: { active: true } },
    );
    const [observer] = MockResizeObserver.instances;
    expect(observer.observed).toEqual([main]);

    jest
      .spyOn(main, 'getBoundingClientRect')
      .mockReturnValue({ left: 72, right: 1000 } as DOMRect);
    act(() => observer.callback());
    expect(result.current).toEqual({ left: 72, right: 200 });

    rerender({ active: false });

    expect(observer.disconnected).toBe(true);
    expect(result.current).toBeUndefined();
  });
});
