import { useCallback, useEffect, useRef, useState } from 'react';
import { makeStyles } from '@material-ui/core/styles';
import { EmptyState } from '@backstage/core-components';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { CookieAuthRefreshProvider } from '@backstage/plugin-auth-react';
import { Entity } from '@backstage/catalog-model';
import {
  DEFINITION_OMITTED_ANNOTATION,
  BRUNO_PLUGIN_ID,
  BrunoEntity,
} from '@usebruno/backstage-plugin-bruno-common';
import useContentAreaBounds from '../../hooks/useContentAreaBounds';
import useUnpinnedSidebar from '../../hooks/useUnpinnedSidebar';
import { entityTitle } from '../../lib/brunoEntity';
import { brunoTranslationRef } from '../../translation';
import CollectionFrame from './CollectionFrame';
import EntityTabRowAction from './EntityTabRowAction';
import FullScreenButton from './FullScreenButton';
import FullScreenHeader from './FullScreenHeader';

const useStyles = makeStyles(theme => ({
  '@global': {
    '.bui-Container:has([data-bruno-collection-view])': {
      paddingInline: 0,
      paddingBottom: 0,
      marginBottom: 0,
    },
    'main > article:has([data-bruno-collection-view])': {
      paddingTop: theme.spacing(1.5),
      paddingInline: 0,
      paddingBottom: 0,
    },
    'main:has([data-bruno-collection-view]) .bui-HeaderBottom': {
      marginBottom: theme.spacing(1.5),
    },
  },
  fullScreen: {
    position: 'fixed',
    top: 0,
    bottom: 0,
    zIndex: theme.zIndex.appBar - 1,
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: theme.palette.background.default,
    outline: 'none',
  },
  toolbar: {
    display: 'flex',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginBottom: theme.spacing(1),
  },
}));

interface CollectionViewProps {
  entity: BrunoEntity;
  parentEntity?: Entity;
  showFullScreenButton?: boolean;
  fullScreen?: boolean;
  onFullScreenChange?: (fullScreen: boolean) => void;
}

const CollectionView: React.FC<CollectionViewProps> = ({
  entity,
  parentEntity,
  showFullScreenButton = true,
  fullScreen,
  onFullScreenChange,
}) => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const classes = useStyles();
  const [ownFullScreen, setOwnFullScreen] = useState(false);
  const isFullScreen = fullScreen || ownFullScreen;
  const setFullScreen = onFullScreenChange ?? setOwnFullScreen;
  const close = useCallback(() => setFullScreen(false), [setFullScreen]);
  const { namespace = 'default', name } = entity.metadata;
  const title = entityTitle(entity);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const bounds = useContentAreaBounds(containerRef, isFullScreen);
  useUnpinnedSidebar(isFullScreen);

  useEffect(() => {
    if (!isFullScreen) {
      return undefined;
    }
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullScreen, close]);

  useEffect(() => {
    if (!isFullScreen) {
      return undefined;
    }
    const previouslyFocused = document.activeElement as HTMLElement | null;
    containerRef.current?.focus();
    return () => {
      if (previouslyFocused?.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [isFullScreen]);

  if (!entity.spec?.definition) {
    const failed =
      entity.metadata.annotations?.[DEFINITION_OMITTED_ANNOTATION] === 'error';
    return (
      <EmptyState
        missing="data"
        title={
          failed
            ? t('collection.emptyState.failedTitle')
            : t('collection.emptyState.pendingTitle')
        }
        description={
          failed
            ? t('collection.emptyState.failedDescription')
            : t('collection.emptyState.pendingDescription')
        }
      />
    );
  }

  return (
    <>
      {showFullScreenButton && (
        <EntityTabRowAction
          fallbackClassName={classes.toolbar}
          inert={isFullScreen}
        >
          <FullScreenButton onClick={() => setFullScreen(true)} />
        </EntityTabRowAction>
      )}
      <div
        ref={containerRef}
        data-bruno-collection-view
        className={isFullScreen ? classes.fullScreen : undefined}
        style={
          isFullScreen
            ? { left: bounds?.left ?? 0, right: bounds?.right ?? 0 }
            : undefined
        }
        role={isFullScreen ? 'dialog' : undefined}
        aria-label={isFullScreen ? title : undefined}
        tabIndex={isFullScreen ? -1 : undefined}
      >
        {isFullScreen && (
          <FullScreenHeader
            entity={entity}
            parentEntity={parentEntity}
            onClose={close}
          />
        )}
        <CookieAuthRefreshProvider pluginId={BRUNO_PLUGIN_ID}>
          <CollectionFrame
            namespace={namespace}
            name={name}
            fullScreen={isFullScreen}
          />
        </CookieAuthRefreshProvider>
      </div>
    </>
  );
};

export default CollectionView;
