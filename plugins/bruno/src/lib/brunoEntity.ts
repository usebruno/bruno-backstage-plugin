import { Entity } from '@backstage/catalog-model';
import { type BrunoEntity } from '@usebruno/backstage-plugin-bruno-common';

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
