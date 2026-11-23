import { repoRootFromCollectionUrl } from './scmUrl';

const BRUNO_FETCH_BASE_URL = 'https://fetch.usebruno.com/';

export function buildBrunoDeepLink(sourceUrl: string): string {
  const encoded = encodeURIComponent(repoRootFromCollectionUrl(sourceUrl));
  return `${BRUNO_FETCH_BASE_URL}?url=${encoded}`;
}

export function openInBruno(sourceUrl?: string): void {
  if (!sourceUrl) {
    return;
  }
  window.open(buildBrunoDeepLink(sourceUrl), '_blank', 'noopener,noreferrer');
}
