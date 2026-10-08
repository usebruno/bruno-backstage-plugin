import { useApi } from '@backstage/frontend-plugin-api';
import { brunoApiRef, type BrunoApi } from '../api/BrunoApi';
import { useCallback, useEffect, useRef, useState } from 'react';
import { validateScmRepoUrl } from '../lib/scmProviders';
import { Probe } from '../api/types';

export default function useCollectionProbe() {
  const brunoApi = useApi<BrunoApi>(brunoApiRef);
  const [probe, setProbe] = useState<Probe>({ status: 'empty' });
  const latestRequest = useRef(0);

  const reset = useCallback(() => {
    latestRequest.current += 1;
    setProbe({ status: 'empty' });
  }, []);

  const initiateUrlProbe = useCallback(
    (url: string) => {
      const request = ++latestRequest.current;
      const isStale = () => request !== latestRequest.current;
      const trimmedUrl = url.trim();

      if (!trimmedUrl) {
        setProbe({ status: 'empty' });
        return;
      }

      const clientError = validateScmRepoUrl(trimmedUrl);
      if (clientError) {
        setProbe({ status: 'invalid', message: clientError });
        return;
      }

      setProbe({ status: 'probing' });

      brunoApi
        .probeCollection(trimmedUrl)
        .then(response => {
          if (isStale()) {
            return;
          }
          if (response.found) {
            setProbe({ status: 'found', manifest: response.manifest });
          } else if (response.reason === 'no-manifest') {
            setProbe({ status: 'no-manifest' });
          } else {
            setProbe({ status: 'unreadable', message: response.message });
          }
        })
        .catch((error: unknown) => {
          if (isStale()) {
            return;
          }
          setProbe({
            status: 'unreadable',
            message: error instanceof Error ? error.message : String(error),
          });
        });
    },
    [brunoApi],
  );

  useEffect(
    () => () => {
      latestRequest.current += 1;
    },
    [],
  );

  return {
    probe,
    initiateUrlProbe,
    reset,
  };
}
