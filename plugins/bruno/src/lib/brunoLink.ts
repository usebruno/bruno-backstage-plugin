type ScmProviderId = 'github' | 'gitlab' | 'bitbucket';

export interface ScmProviderInfo {
  id: string;
  label: string;
}

const PROVIDERS: Record<ScmProviderId, ScmProviderInfo> = {
  github: { id: 'github', label: 'GitHub' },
  gitlab: { id: 'gitlab', label: 'GitLab' },
  bitbucket: { id: 'bitbucket', label: 'Bitbucket' },
};

const PUBLIC_HOSTS: Record<string, ScmProviderId> = {
  'github.com': 'github',
  'gitlab.com': 'gitlab',
  'bitbucket.org': 'bitbucket',
};

const SELF_HOSTED_ORDER: ScmProviderId[] = ['gitlab', 'bitbucket', 'github'];

const BRUNO_FETCH_BASE_URL = 'https://fetch.usebruno.com/';

export function scmProviderFromUrl(url: string): ScmProviderInfo | undefined {
  let hostname: string;
  try {
    hostname = new URL(url).hostname.toLowerCase();
  } catch {
    return undefined;
  }
  const exact = PUBLIC_HOSTS[hostname];
  if (exact) {
    return PROVIDERS[exact];
  }
  const firstLabel = hostname.split('.')[0];
  const byLabel = SELF_HOSTED_ORDER.find(id => firstLabel === id);
  if (byLabel) {
    return PROVIDERS[byLabel];
  }
  const bySubstring = SELF_HOSTED_ORDER.find(id => hostname.includes(id));
  return bySubstring ? PROVIDERS[bySubstring] : undefined;
}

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

export function buildBrunoDeepLink(sourceUrl: string): string {
  const encoded = encodeURIComponent(repoRootFromCollectionUrl(sourceUrl));
  return `${BRUNO_FETCH_BASE_URL}?url=${encoded}`;
}
