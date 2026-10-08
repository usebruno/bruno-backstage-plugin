import { buildBrunoDeepLink } from '../lib/brunoLink';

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
