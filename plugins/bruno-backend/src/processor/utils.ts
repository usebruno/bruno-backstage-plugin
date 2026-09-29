import type { Entity } from '@backstage/catalog-model';
import { LocationSpec } from '@backstage/plugin-catalog-common';

/**
 * BRUNO SPECIFIC ANNOTATIONS
 */

export const ORIGIN_ANNOTATION = 'usebruno.com/origin';
export const DEFINITION_OMITTED_ANNOTATION = 'usebruno.com/definition-omitted';
export const DEFINITION_BYTES_ANNOTATION = 'usebruno.com/definition-bytes';
export const RUNTIME_PART_OF_ANNOTATION = 'usebruno.com/runtime-part-of';

export type BrunoOrigin = 'descriptor' | 'config' | 'ui' | 'file';
export const ORIGINS = ['descriptor', 'config', 'ui', 'file'];

export function readRuntimePartOf(entity: Entity): string[] {
  const runtimePartOfs =
    entity.metadata.annotations?.[RUNTIME_PART_OF_ANNOTATION];
  if (!runtimePartOfs) {
    return [];
  }

  return runtimePartOfs
    .split(',')
    .map(r => r.trim())
    .filter(Boolean);
}

export function deriveOrigin(
  entity: Entity,
  location?: LocationSpec,
): BrunoOrigin {
  const declared = entity.metadata.annotations?.[ORIGIN_ANNOTATION];
  if (declared && ORIGINS.includes(declared)) {
    return declared as BrunoOrigin;
  }
  return location?.type === 'file' ? 'file' : 'descriptor';
}

export function validateUrl(url: string) {
  return !/^https?:\/\//i.test(url);
}
