import { Entity } from '@backstage/catalog-model';
import {
  BRUNO_RUNTIME_PART_OF_ANNOTATION,
  type BrunoEntity,
} from '@usebruno/backstage-plugin-bruno-common';
import { tryNormaliseApiRef } from './apiRef';

export function brunoSpec(entity: BrunoEntity) {
  return entity.spec ?? {};
}

export function sourceUrl(entity: Entity): string | undefined {
  const url = brunoSpec(entity as BrunoEntity).url;
  return typeof url === 'string' && url ? url : undefined;
}

export function version(entity: Entity): string {
  return brunoSpec(entity as BrunoEntity).version ?? '--';
}

export function runtimePartOfRefs(entity: Entity): string[] {
  const raw = entity.metadata.annotations?.[BRUNO_RUNTIME_PART_OF_ANNOTATION];
  if (!raw) {
    return [];
  }
  return [
    ...new Set(
      raw
        .split(',')
        .map(ref => ref.trim())
        .filter(ref => ref !== ''),
    ),
  ];
}

export type LinkSource = 'descriptor' | 'runtime' | 'both' | 'none';

export function linkSource(
  collection: BrunoEntity,
  apiRef: string,
): LinkSource {
  const target = tryNormaliseApiRef(apiRef);
  if (!target) {
    return 'none';
  }
  const holds = (refs: string[]): boolean =>
    refs.some(ref => tryNormaliseApiRef(ref) === target);

  const inDescriptor = holds(partOfRefs(collection));
  const inRuntime = holds(runtimePartOfRefs(collection));
  if (inDescriptor && inRuntime) {
    return 'both';
  }
  if (inDescriptor) {
    return 'descriptor';
  }
  return inRuntime ? 'runtime' : 'none';
}

export function partOfRefs(entity: BrunoEntity): string[] {
  const refs = brunoSpec(entity).partOf;
  if (!Array.isArray(refs)) {
    return [];
  }
  return [
    ...new Set(
      refs.filter((r): r is string => typeof r === 'string' && !!r.trim()),
    ),
  ];
}
