import { buildBrunoDeepLink } from '@usebruno/backstage-plugin-bruno-common';

export interface OpenInBrunoActions {
  openDeepLink: () => void;
}

export default function useOpenInBruno(sourceUrl?: string): OpenInBrunoActions {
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
  };
}
