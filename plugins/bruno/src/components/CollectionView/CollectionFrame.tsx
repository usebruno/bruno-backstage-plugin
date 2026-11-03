import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { makeStyles, useTheme } from '@material-ui/core/styles';
import { Progress, WarningPanel } from '@backstage/core-components';
import { useApi, useTranslationRef } from '@backstage/frontend-plugin-api';
import { brunoApiRef } from '../../api/BrunoApi';
import { errorMessage } from '../../lib/errorMessage';
import { brunoTranslationRef } from '../../translation';

const MIN_FRAME_HEIGHT = 320;

const useStyles = makeStyles({
  frame: {
    display: 'block',
    width: '100%',
    border: 'none',
  },
  fullScreenFrame: {
    flex: 1,
    minHeight: 0,
  },
});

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
  const bottomGutter = theme.spacing(3);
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

  const recompute = useCallback(() => {
    const node = frameRef.current;
    if (node) {
      setHeight(
        Math.max(
          MIN_FRAME_HEIGHT,
          window.innerHeight - node.getBoundingClientRect().top - bottomGutter,
        ),
      );
    }
  }, [bottomGutter]);

  useLayoutEffect(() => {
    if (fullScreen) {
      return undefined;
    }
    window.addEventListener('resize', recompute);
    return () => window.removeEventListener('resize', recompute);
  }, [fullScreen, recompute]);

  useLayoutEffect(() => {
    if (!fullScreen) {
      recompute();
    }
  }, [fullScreen, recompute, src, isIframeLoading]);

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
        className={
          fullScreen
            ? `${classes.frame} ${classes.fullScreenFrame}`
            : classes.frame
        }
        style={fullScreen ? undefined : { height }}
        onLoad={() => setIsFrameLoading(false)}
      />
    </>
  );
};

export default CollectionFrame;
