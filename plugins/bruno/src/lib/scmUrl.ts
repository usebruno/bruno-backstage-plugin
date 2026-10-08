import { scmProviderFromUrl } from './scmProviders';

function gitlabProjectSegments(segments: string[]): string[] {
  const dash = segments.indexOf('-');
  return dash === -1 ? segments : segments.slice(0, dash);
}

export function repoRootFromCollectionUrl(url: string): string {
  try {
    const u = new URL(url);
    const seg = u.pathname.split('/').filter(Boolean);
    const projectSegments =
      scmProviderFromUrl(url)?.id === 'gitlab'
        ? gitlabProjectSegments(seg)
        : seg.slice(0, 2);
    if (projectSegments.length < 2) {
      return url;
    }
    return `${u.origin}/${projectSegments.join('/')}`;
  } catch {
    return url;
  }
}
