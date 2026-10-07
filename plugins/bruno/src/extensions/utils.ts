import { Entity } from '@backstage/catalog-model';

export function isApiEntity(entity: Entity): boolean {
  return entity.kind.toLocaleLowerCase('en-US') === 'api';
}

export function isBrunoEntity(entity: Entity): boolean {
  return entity.kind.toLocaleLowerCase('en-US') === 'bruno';
}
