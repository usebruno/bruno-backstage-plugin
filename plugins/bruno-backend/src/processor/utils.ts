import type { Entity } from '@backstage/catalog-model';
import type { LocationSpec } from '@backstage/plugin-catalog-common';
import {
  BrunoOrigin,
  ORIGIN_ANNOTATION,
  RUNTIME_PART_OF_ANNOTATION,
} from '@usebruno/backstage-plugin-bruno-common';

const ORIGINS: BrunoOrigin[] = ['descriptor', 'config', 'file', 'ui'];

function isOrigin(value: string): value is BrunoOrigin {
  return (ORIGINS as readonly string[]).includes(value);
}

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
  if (declared && isOrigin(declared)) {
    return declared;
  }
  return location?.type === 'file' ? 'file' : 'descriptor';
}

export function keep(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

export function sameAnnotations(
  a: Record<string, string>,
  b: Record<string, string>,
): boolean {
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length && keys.every(k => a[k] === b[k])
  );
}
