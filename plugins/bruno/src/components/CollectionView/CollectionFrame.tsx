import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { makeStyles, useTheme } from '@material-ui/core/styles';
import { Progress, WarningPanel } from '@backstage/core-components';
import { useApi, useTranslationRef } from '@backstage/frontend-plugin-api';
import { brunoApiRef } from '../../api/BrunoApi';
import { errorMessage } from '../../lib/errorMessage';
import { brunoTranslationRef } from '../../translation';

const BOTTOM_GUTTER = 24;
const MIN_FRAME_HEIGHT = 320;

const useStyles = makeStyles(theme => ({
  frame: {
    display: 'block',
    width: `calc(100% + ${theme.spacing(4)}px)`,
    margin: theme.spacing(0, -2),
    boxSizing: 'border-box',
    border: 'none',
    '@media (min-width: 640px)': {
      width: `calc(100% + ${theme.spacing(5)}px)`,
      margin: theme.spacing(0, -2.5),
    },
  },
  fullScreenFrame: {
    display: 'block',
    flex: 1,
    minHeight: 0,
    width: '100%',
    border: 'none',
  },
}));

interface CollectionFrameProps {
  namespace: string;
  name: string;
  fullScreen?: boolean;
}

const CollectionFrame: React.FC<CollectionFrameProps> = ({
  namespace,
  name,
  fullScreen = false,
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
    if (fullScreen) {
      return undefined;
    }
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
  }, [src, fullScreen]);

  if (error) {
    return (
      <WarningPanel
        severity="error"
        title={t('collection.loadError')}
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
        title={t('collection.frameTitle')}
        src={src}
        sandbox="allow-scripts allow-same-origin allow-popups"
        className={fullScreen ? classes.fullScreenFrame : classes.frame}
        style={fullScreen ? undefined : { height }}
        onLoad={() => setIsFrameLoading(false)}
      />
    </>
  );
};

export default CollectionFrame;
