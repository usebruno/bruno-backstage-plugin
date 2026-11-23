import { Entity } from '@backstage/catalog-model';
import {
  BRUNO_KIND,
  ORIGIN_ANNOTATION,
} from '@usebruno/backstage-plugin-bruno-common';

export function isApiEntity(entity: Entity): boolean {
  return entity.kind.toLocaleLowerCase('en-US') === 'api';
}

export function isBrunoEntity(entity: Entity): boolean {
  return (
    entity.kind.toLocaleLowerCase('en-US') ===
    BRUNO_KIND.toLocaleLowerCase('en-US')
  );
}

export function isUiBrunoEntity(entity: Entity): boolean {
  return (
    isBrunoEntity(entity) &&
    entity.metadata.annotations?.[ORIGIN_ANNOTATION] === 'ui'
  );
}
