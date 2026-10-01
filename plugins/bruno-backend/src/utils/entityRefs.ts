import { parseEntityRef, stringifyEntityRef } from '@backstage/catalog-model';

export function normaliseApiRef(ref: string): string {
  return stringifyEntityRef(
    parseEntityRef(ref, { defaultKind: 'API', defaultNamespace: 'default' }),
  );
}

export function normaliseCollectionRef(ref: string): string {
  return stringifyEntityRef(
    parseEntityRef(ref, { defaultKind: 'Bruno', defaultNamespace: 'default' }),
  );
}
