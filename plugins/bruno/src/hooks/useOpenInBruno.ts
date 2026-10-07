import { useState } from 'react';
import { buildBrunoDeepLink } from '../lib/brunoLink';

export interface OpenInBrunoActions {
  openDeepLink: () => void;
  snack: string | null;
  dismissSnack: () => void;
}

export default function useOpenInBruno(sourceUrl?: string): OpenInBrunoActions {
  const [snack, setSnack] = useState<string | null>(null);

  return {
    openDeepLink: () => {
      if (!sourceUrl) {
        return;
      }
      window.open(
        buildBrunoDeepLink(sourceUrl),
        '_blank',
        'noopener,noreferrer',
      );
    },
    snack,
    dismissSnack: () => setSnack(null),
  };
}
