import { RefObject, useLayoutEffect, useState } from 'react';

export default function useContentAreaBounds(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
) {
  const [bounds, setBounds] = useState<{ left: number; right: number }>();

  useLayoutEffect(() => {
    if (!active) {
      setBounds(undefined);
      return undefined;
    }
    const area = ref.current?.closest('main') ?? document.body;
    const measure = () => {
      const rect = area.getBoundingClientRect();
      setBounds({
        left: rect.left,
        right: Math.max(0, document.documentElement.clientWidth - rect.right),
      });
    };
    measure();
    window.addEventListener('resize', measure);
    const observer =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(measure);
    observer?.observe(area);
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [ref, active]);

  return bounds;
}
