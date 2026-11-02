import { renderHook } from '@testing-library/react';
import useUnpinnedSidebar from './useUnpinnedSidebar';

let mockPinState: { isPinned: boolean; toggleSidebarPinState: jest.Mock };

jest.mock('@backstage/core-components', () => ({
  useSidebarPinState: () => mockPinState,
}));

const renderPinHook = (active: boolean) =>
  renderHook(({ isActive }) => useUnpinnedSidebar(isActive), {
    initialProps: { isActive: active },
  });

describe('useUnpinnedSidebar', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    mockPinState = {
      isPinned: true,
      toggleSidebarPinState: jest.fn(() => {
        mockPinState.isPinned = !mockPinState.isPinned;
      }),
    };
  });

  it('unpins while active and pins again when deactivated', () => {
    const { rerender } = renderPinHook(true);
    expect(mockPinState.isPinned).toBe(false);

    rerender({ isActive: false });

    expect(mockPinState.isPinned).toBe(true);
    expect(mockPinState.toggleSidebarPinState).toHaveBeenCalledTimes(2);
  });

  it('pins again when unmounted while active', () => {
    const { unmount } = renderPinHook(true);

    unmount();

    expect(mockPinState.isPinned).toBe(true);
  });

  it('pins again after a reload that happened while active', () => {
    renderPinHook(true).unmount();
    mockPinState.toggleSidebarPinState.mockClear();
    window.sessionStorage.setItem(
      'bruno:collection-docs:unpinned-sidebar',
      'true',
    );
    mockPinState.isPinned = false;

    const { rerender } = renderPinHook(true);
    expect(mockPinState.toggleSidebarPinState).not.toHaveBeenCalled();

    rerender({ isActive: false });

    expect(mockPinState.isPinned).toBe(true);
  });

  it('pins again when mounted inactive after a reload while active', () => {
    window.sessionStorage.setItem(
      'bruno:collection-docs:unpinned-sidebar',
      'true',
    );
    mockPinState.isPinned = false;

    renderPinHook(false);

    expect(mockPinState.isPinned).toBe(true);
  });

  it('leaves a sidebar that was already unpinned alone', () => {
    mockPinState.isPinned = false;

    const { rerender } = renderPinHook(true);
    rerender({ isActive: false });

    expect(mockPinState.toggleSidebarPinState).not.toHaveBeenCalled();
  });

  it('does not toggle again when the user pinned the sidebar meanwhile', () => {
    const { rerender } = renderPinHook(true);
    mockPinState.toggleSidebarPinState();
    mockPinState.toggleSidebarPinState.mockClear();

    rerender({ isActive: false });

    expect(mockPinState.toggleSidebarPinState).not.toHaveBeenCalled();
    expect(
      window.sessionStorage.getItem('bruno:collection-docs:unpinned-sidebar'),
    ).toBeNull();
  });
});
