import { Entity } from '@backstage/catalog-model';
import { type BrunoEntity } from '@usebruno/backstage-plugin-bruno-common';

function brunoSpec(entity: BrunoEntity) {
  return entity.spec ?? {};
}

export function sourceUrl(entity: Entity): string | undefined {
  const url = brunoSpec(entity as BrunoEntity).url;
  return typeof url === 'string' && url ? url : undefined;
}

export function version(entity: Entity): string {
  return brunoSpec(entity as BrunoEntity).version ?? '';
}
