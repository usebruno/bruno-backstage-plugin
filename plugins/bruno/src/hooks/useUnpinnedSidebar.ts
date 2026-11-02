import { useEffect, useRef } from 'react';
import { useSidebarPinState } from '@backstage/core-components';

const UNPINNED_MARKER = 'bruno:collection-docs:unpinned-sidebar';

function hasMarker() {
  try {
    return window.sessionStorage.getItem(UNPINNED_MARKER) === 'true';
  } catch {
    return false;
  }
}

function setMarker(value: boolean) {
  try {
    if (value) {
      window.sessionStorage.setItem(UNPINNED_MARKER, 'true');
    } else {
      window.sessionStorage.removeItem(UNPINNED_MARKER);
    }
  } catch {
    return;
  }
}

export default function useUnpinnedSidebar(active: boolean) {
  const pinState = useSidebarPinState();
  const pinStateRef = useRef(pinState);
  pinStateRef.current = pinState;

  useEffect(() => {
    const repin = () => {
      if (!hasMarker()) {
        return;
      }
      setMarker(false);
      if (!pinStateRef.current.isPinned) {
        pinStateRef.current.toggleSidebarPinState();
      }
    };

    if (!active) {
      repin();
      return undefined;
    }
    if (pinStateRef.current.isPinned) {
      pinStateRef.current.toggleSidebarPinState();
      setMarker(true);
    }
    return repin;
  }, [active]);
}
