import { Entity } from '@backstage/catalog-model';
import { type BrunoEntity } from '@usebruno/backstage-plugin-bruno-common';
import { parse } from 'yaml';

export function sourceUrl(entity: Entity): string | undefined {
  const url = (entity as BrunoEntity).spec.url;
  return typeof url === 'string' && url ? url : undefined;
}

export function version(entity: Entity): string {
  return (entity as BrunoEntity).metadata.version ?? '';
}

export function entityTitle(entity: Entity): string {
  return entity.metadata.title ?? entity.metadata.name;
}

export function collectionDocs(entity: Entity): string | undefined {
  const definition = (entity as BrunoEntity).spec.definition;
  if (!definition) {
    return undefined;
  }
  try {
    const docs = parse(definition)?.docs;
    const content = docs && typeof docs === 'object' ? docs.content : docs;
    return typeof content === 'string' && content.trim() ? content : undefined;
  } catch {
    return undefined;
  }
}
