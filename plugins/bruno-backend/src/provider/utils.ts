import {
  BRUNO_API_VERSION,
  BRUNO_COLLECTION_TYPE,
  BRUNO_KIND,
  BrunoOrigin,
  ORIGIN_ANNOTATION,
} from '@usebruno/backstage-plugin-common';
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
    kind: BRUNO_KIND,
    metadata: {
      name,
      ...(title && { title }),
      tags: ['bruno'],
      annotations: {
        'backstage.io/managed-by-location': location,
        'backstage.io/managed-by-origin-location': location,
        ...((origin === 'ui' || origin === 'config') && {
          'backstage.io/edit-url': '',
        }),
        'backstage.io/source-location': `${location}/`,
        [ORIGIN_ANNOTATION]: origin,
      },
    },
    spec: {
      type: BRUNO_COLLECTION_TYPE,
      url,
      ...(owner && { owner }),
      ...(partOf.length > 0 && { partOf }),
    },
  };
}
