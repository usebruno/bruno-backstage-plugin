import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { makeStyles, useTheme } from '@material-ui/core/styles';
import { EmptyState, Progress, WarningPanel } from '@backstage/core-components';
import { useApi, useTranslationRef } from '@backstage/frontend-plugin-api';
import { useEntity } from '@backstage/plugin-catalog-react';
import { CookieAuthRefreshProvider } from '@backstage/plugin-auth-react';
import {
  DEFINITION_OMITTED_ANNOTATION,
  BRUNO_PLUGIN_ID,
  BrunoEntity,
} from '@usebruno/backstage-plugin-bruno-common';
import { brunoApiRef } from '../../api/BrunoApi';
import { errorMessage } from '../../lib/errorMessage';
import { brunoTranslationRef } from '../../translation';

const BOTTOM_GUTTER = 24;
const MIN_FRAME_HEIGHT = 320;

const useStyles = makeStyles(theme => ({
  docsFrame: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    border: `1px solid ${theme.palette.border}`,
    borderRadius: theme.shape.borderRadius,
  },
}));

const DocsFrame = ({
  namespace,
  name,
}: {
  namespace: string;
  name: string;
}) => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const brunoApi = useApi(brunoApiRef);
  const theme = useTheme();
  const classes = useStyles();
  const mode: 'light' | 'dark' =
    theme.palette.type === 'dark' ? 'dark' : 'light';
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const [height, setHeight] = useState<number>();
  const [src, setSrc] = useState<string | null>(null);
  const [isIframeLoading, setIsFrameLoading] = useState(true);
  const [error, setError] = useState<unknown | null>(null);

  useEffect(() => {
    let cancelled = false;
    setSrc(null);
    setError(null);
    brunoApi
      .getDocsUrl(namespace, name, modeRef.current)
      .then(url => !cancelled && setSrc(url))
      .catch(e => !cancelled && setError(e));
    return () => {
      cancelled = true;
    };
  }, [brunoApi, namespace, name]);

  useEffect(() => {
    if (!src || isIframeLoading) {
      return;
    }
    frameRef.current?.contentWindow?.postMessage(
      { type: 'bruno:theme', mode },
      new URL(src).origin,
    );
  }, [src, isIframeLoading, mode]);

  useLayoutEffect(() => {
    const recompute = () => {
      const node = frameRef.current;
      if (node) {
        setHeight(
          Math.max(
            MIN_FRAME_HEIGHT,
            window.innerHeight -
              node.getBoundingClientRect().top -
              BOTTOM_GUTTER,
          ),
        );
      }
    };
    recompute();
    window.addEventListener('resize', recompute);
    return () => window.removeEventListener('resize', recompute);
  }, [src]);

  if (error) {
    return (
      <WarningPanel
        severity="error"
        title={t('apiDocs.loadError')}
        message={errorMessage(error)}
      />
    );
  }
  if (!src) {
    return <Progress />;
  }
  return (
    <>
      {isIframeLoading && <Progress />}
      <iframe
        ref={frameRef}
        title={t('apiDocs.frameTitle')}
        src={src}
        sandbox="allow-scripts allow-same-origin allow-popups"
        className={classes.docsFrame}
        style={{ height }}
        onLoad={() => setIsFrameLoading(false)}
      />
    </>
  );
};

const ApiDocs = () => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const { entity } = useEntity<BrunoEntity>();
  const { namespace = 'default', name } = entity.metadata;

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
    <CookieAuthRefreshProvider pluginId={BRUNO_PLUGIN_ID}>
      <DocsFrame namespace={namespace} name={name} />
    </CookieAuthRefreshProvider>
  );
};

export default ApiDocs;
