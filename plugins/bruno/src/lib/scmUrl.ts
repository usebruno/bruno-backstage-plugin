import { scmProviderFromUrl } from '@usebruno/backstage-plugin-bruno-common';

const VIEW_SEGMENTS = ['tree', 'blob', 'raw', 'src'];

export function collectionPathFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const segments = u.pathname
      .split('/')
      .filter(Boolean)
      .map(segment => decodeURIComponent(segment));

    if (scmProviderFromUrl(url)?.id === 'gitlab') {
      // `<namespace…>/<repo>/-/<view>/<ref>/<path…>`
      const dash = segments.indexOf('-');
      if (dash === -1 || !VIEW_SEGMENTS.includes(segments[dash + 1] ?? '')) {
        return '';
      }
      return segments.slice(dash + 3).join('/');
    }

    // `<namespace>/<repo>/<view>/<ref>/<path…>`
    if (segments.length < 5 || !VIEW_SEGMENTS.includes(segments[2])) {
      return '';
    }
    return segments.slice(4).join('/');
  } catch {
    return '';
  }
}

export function descriptorPathForCollection(
  collectionUrl: string,
  filename: string,
): string {
  const folder = collectionPathFromUrl(collectionUrl);
  return folder ? `${folder}/${filename}` : filename;
}
