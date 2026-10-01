import { InputError } from '@backstage/errors';
import { parseEntityRef, stringifyEntityRef } from '@backstage/catalog-model';

export function normaliseApiRef(ref: string): string {
  return stringifyEntityRef(
    parseEntityRef(ref, { defaultKind: 'API', defaultNamespace: 'default' }),
  );
}

function readApiRef(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new InputError('An API entity reference is required.');
  }
  try {
    return normaliseApiRef(raw);
  } catch (e) {
    throw new InputError(
      `"${raw}" is not a usable entity reference: ${String(
        (e as Error)?.message ?? e,
      )}`,
    );
  }
}

export function readOptionalApiRefs(raw: unknown): string[] {
  if (raw === undefined || raw === null) {
    return [];
  }
  if (!Array.isArray(raw)) {
    throw new InputError('`partOf` must be a list of API entity references.');
  }
  return [...new Set(raw.map(readApiRef))];
}
