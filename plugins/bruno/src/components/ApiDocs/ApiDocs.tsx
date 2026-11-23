import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTheme } from '@material-ui/core/styles';
import { EmptyState, Progress, WarningPanel } from '@backstage/core-components';
import { useApi } from '@backstage/frontend-plugin-api';
import { useEntity } from '@backstage/plugin-catalog-react';
import { CookieAuthRefreshProvider } from '@backstage/plugin-auth-react';
import {
  DEFINITION_OMITTED_ANNOTATION,
  BRUNO_PLUGIN_ID,
  BrunoEntity,
} from '@usebruno/backstage-plugin-bruno-common';
import { brunoApiRef } from '../../api/BrunoApi';
import { errorMessage } from '../../lib/errorMessage';

const BOTTOM_GUTTER = 24;
const MIN_FRAME_HEIGHT = 320;

const DocsFrame = ({
  namespace,
  name,
}: {
  namespace: string;
  name: string;
}) => {
  const brunoApi = useApi(brunoApiRef);
  const theme = useTheme();
  const mode = theme.palette.type === 'dark' ? 'dark' : 'light';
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
      .getDocsUrl(namespace, name, mode)
      .then(url => !cancelled && setSrc(url))
      .catch(e => !cancelled && setError(e));
    return () => {
      cancelled = true;
    };
  }, [brunoApi, namespace, name, mode]);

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
        title="Could not load the collection docs"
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
        title="Collection Docs"
        src={src}
        sandbox="allow-scripts allow-same-origin allow-popups"
        style={{ display: 'block', width: '100%', border: 0, height }}
        onLoad={() => setIsFrameLoading(false)}
      />
    </>
  );
};

const ApiDocs = () => {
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
            ? 'Collection docs could not be generated'
            : 'No collection docs yet'
        }
        description={
          failed
            ? "The collection could not be read. Check the entity's processing errors."
            : 'Docs are generated the first time Backstage reads the collection from source control. Check back in a minute.'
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
