import { BRUNO_API_VERSION } from '../processor/BrunoEntitySchema';
import { BrunoOrigin, ORIGIN_ANNOTATION } from '../processor/utils';
import { sanitizeName } from '../utils/sanitizeName';
import { BrunoEntity } from '../types';
import { SourceOrigin } from './types';

export const LOCATION_TYPE = 'bruno-collection';

export function describeOrigin(origin: SourceOrigin): string {
  if (origin === 'config') {
    return 'app-config.yaml';
  }
  return 'added from the Bruno UI';
}

export function disambiguationAdvice(
  losing: SourceOrigin,
  winning: SourceOrigin,
): string {
  if (losing === 'ui' && winning === 'config') {
    return (
      'Remove the collection from the Bruno dashboard and add it again under a ' +
      'different name, or set `name:` on the bruno.collections entry.'
    );
  }
  if (losing === 'config' && winning === 'ui') {
    return 'Set `name:` on the bruno.collections entry to disambiguate.';
  }
  if (losing === 'ui') {
    return 'Remove one of the two collections from the Bruno dashboard.';
  }
  return 'Set `name:` on one of the two bruno.collections entries to disambiguate.';
}

export function buildEntity(input: {
  name: string;
  title?: string;
  url: string;
  partOf: string[];
  owner?: string;
  origin: BrunoOrigin;
}): BrunoEntity {
  const { name, title, url, partOf, owner, origin } = input;
  const location = `url:${url}`;

  return {
    apiVersion: BRUNO_API_VERSION,
    kind: 'Bruno',
    metadata: {
      name,
      ...(title && { title }),
      tags: ['bruno'],
      annotations: {
        'backstage.io/managed-by-location': location,
        'backstage.io/managed-by-origin-location': location,
        'backstage.io/source-location': `${location}/`,
        [ORIGIN_ANNOTATION]: origin,
      },
    },
    spec: {
      type: 'bruno-collection',
      url,
      ...(owner && { owner }),
      ...(partOf.length > 0 && { partOf }),
    },
  };
}

export function collectionNameFromUrl(normalizedUrl: string): string {
  return sanitizeName(lastPathSegment(normalizedUrl));
}

/** The last non-empty path segment of a URL — the collection folder name. */
function lastPathSegment(url: string): string {
  const segments = url
    .split(/[?#]/)[0]
    .split('/')
    .filter(segment => segment !== '');
  return segments[segments.length - 1] ?? '';
}
