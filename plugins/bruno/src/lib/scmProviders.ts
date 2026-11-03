import { BrunoTranslationFunction } from '../translation';

export type ScmProviderId = 'github' | 'gitlab' | 'bitbucket';

interface ScmProviderInfo {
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

export function validateScmRepoUrl(
  value: string,
  t: BrunoTranslationFunction,
): string | undefined {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return t('validation.urlInvalid');
  }
  const provider = scmProviderFromUrl(value);
  if (!provider) {
    return t('validation.urlUnsupportedProvider');
  }

  if (parsed.pathname.includes('/blob/')) {
    return t('validation.urlIsFile');
  }
  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length < 2) {
    return provider.id === 'gitlab'
      ? t('validation.urlMissingGroupProject')
      : t('validation.urlMissingOwnerRepo');
  }
  return undefined;
}
