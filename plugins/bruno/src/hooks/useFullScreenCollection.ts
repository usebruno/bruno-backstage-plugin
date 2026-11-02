import { useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Entity, stringifyEntityRef } from '@backstage/catalog-model';

const FULL_SCREEN_PARAM = 'fullscreen-collection';

type FullScreenState = { brunoCollectionFullScreen?: boolean } | null;

export default function useFullScreenCollection() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const fullScreenRef = searchParams.get(FULL_SCREEN_PARAM) ?? undefined;
  const openedHere = Boolean(
    (location.state as FullScreenState)?.brunoCollectionFullScreen,
  );

  const open = useCallback(
    (entity: Entity) => {
      setSearchParams(
        params => {
          const next = new URLSearchParams(params);
          next.set(FULL_SCREEN_PARAM, stringifyEntityRef(entity));
          return next;
        },
        { state: { brunoCollectionFullScreen: true } },
      );
    },
    [setSearchParams],
  );

  const close = useCallback(() => {
    if (openedHere) {
      navigate(-1);
      return;
    }
    setSearchParams(
      params => {
        const next = new URLSearchParams(params);
        next.delete(FULL_SCREEN_PARAM);
        return next;
      },
      { replace: true },
    );
  }, [openedHere, navigate, setSearchParams]);

  return { fullScreenRef, open, close };
}
