import { scmProviderFromUrl } from '@usebruno/backstage-plugin-bruno-common';
import { BrunoTranslationFunction } from '../translation';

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
