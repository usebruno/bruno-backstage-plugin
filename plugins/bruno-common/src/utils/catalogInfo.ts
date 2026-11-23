import { Entity } from '@backstage/catalog-model';
import { stringify } from 'yaml';
import {
  BRUNO_API_VERSION,
  BRUNO_COLLECTION_TYPE,
  BRUNO_KIND,
} from '../constants';

export interface BrunoEntityInput {
  name: string;
  title: string;
  owner?: string;
  partOf: string[];
  url?: string;
}

export function buildBrunoEntity({
  name,
  title,
  owner,
  partOf,
  url,
}: BrunoEntityInput): Entity {
  const trimmedTitle = title.trim();
  return {
    apiVersion: BRUNO_API_VERSION,
    kind: BRUNO_KIND,
    metadata: {
      name: name.trim(),
      ...(trimmedTitle && { title: trimmedTitle }),
    },
    spec: {
      type: BRUNO_COLLECTION_TYPE,
      ...(url && { url }),
      ...(owner && { owner }),
      ...(partOf.length > 0 && { partOf }),
    },
  };
}

export function toCatalogInfoYaml(entity: Entity): string {
  return stringify(entity, { lineWidth: 0 });
}
