import { Entity, stringifyEntityRef } from '@backstage/catalog-model';
import { stringify } from 'yaml';
import { CollectionDetails } from '../hooks/useCollectionDetails';
import {
  BRUNO_COLLECTION_TYPE,
  BRUNO_API_VERSION,
} from '@usebruno/backstage-plugin-bruno-common';

export function toCatalogInfoYaml(entity: Entity): string {
  return stringify(entity, { lineWidth: 0 });
}

export function buildBrunoEntity({
  name,
  title,
  partOf,
  owner,
}: CollectionDetails): Entity {
  const partOfRefs = partOf
    .map(stringifyEntityRef)
    .filter((ref): ref is string => ref !== undefined);

  return {
    apiVersion: BRUNO_API_VERSION,
    kind: 'Bruno',
    metadata: {
      name: name.trim(),
      title: title?.trim(),
    },
    spec: {
      type: BRUNO_COLLECTION_TYPE,
      owner: stringifyEntityRef(owner as Entity),
      ...(partOfRefs.length > 0 ? { partOfRefs } : {}),
    },
  };
}
