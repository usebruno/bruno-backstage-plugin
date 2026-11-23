import { repoRootFromCollectionUrl } from './scmUrl';

const BRUNO_FETCH_BASE_URL = 'https://fetch.usebruno.com/';

export function openInBruno(sourceUrl?: string): void {
  if (!sourceUrl) {
    return;
  }
  const encoded = encodeURIComponent(repoRootFromCollectionUrl(sourceUrl));
  window.open(
    `${BRUNO_FETCH_BASE_URL}?url=${encoded}`,
    '_blank',
    'noopener,noreferrer',
  );
}
