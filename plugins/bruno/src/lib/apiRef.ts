import { parseEntityRef, stringifyEntityRef } from '@backstage/catalog-model';

export function normaliseApiRef(ref: string): string {
  return stringifyEntityRef(
    parseEntityRef(ref, { defaultKind: 'API', defaultNamespace: 'default' }),
  );
}

export function tryNormaliseApiRef(ref: string): string | undefined {
  try {
    return normaliseApiRef(ref);
  } catch {
    return undefined;
  }
}
