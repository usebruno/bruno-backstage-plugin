import { useEffect, useRef } from 'react';
import { makeStyles } from '@material-ui/core/styles';
import { EmptyState } from '@backstage/core-components';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { CookieAuthRefreshProvider } from '@backstage/plugin-auth-react';
import { Entity, stringifyEntityRef } from '@backstage/catalog-model';
import {
  DEFINITION_OMITTED_ANNOTATION,
  BRUNO_PLUGIN_ID,
  BrunoEntity,
} from '@usebruno/backstage-plugin-bruno-common';
import useContentAreaBounds from '../../hooks/useContentAreaBounds';
import useFullScreenDocs from '../../hooks/useFullScreenDocs';
import useUnpinnedSidebar from '../../hooks/useUnpinnedSidebar';
import { entityTitle } from '../../lib/brunoEntity';
import { brunoTranslationRef } from '../../translation';
import DocsFrame from './DocsFrame';
import FullScreenDocsButton from './FullScreenDocsButton';
import FullScreenHeader from './FullScreenHeader';

const useStyles = makeStyles(theme => ({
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
}));

interface CollectionDocsProps {
  entity: BrunoEntity;
  parentEntity?: Entity;
  showFullScreenButton?: boolean;
}

const CollectionDocs: React.FC<CollectionDocsProps> = ({
  entity,
  parentEntity,
  showFullScreenButton = true,
}) => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const classes = useStyles();
  const { fullScreenRef, open, close } = useFullScreenDocs();
  const isFullScreen = fullScreenRef === stringifyEntityRef(entity);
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
            ? t('apiDocs.emptyState.failedTitle')
            : t('apiDocs.emptyState.pendingTitle')
        }
        description={
          failed
            ? t('apiDocs.emptyState.failedDescription')
            : t('apiDocs.emptyState.pendingDescription')
        }
      />
    );
  }

  return (
    <>
      {showFullScreenButton && (
        <FullScreenDocsButton onClick={() => open(entity)} />
      )}
      <div
        ref={containerRef}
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
          <DocsFrame
            namespace={namespace}
            name={name}
            fullScreen={isFullScreen}
          />
        </CookieAuthRefreshProvider>
      </div>
    </>
  );
};

export default CollectionDocs;
