import { InputError } from '@backstage/errors';
import { parseEntityRef, stringifyEntityRef } from '@backstage/catalog-model';
import { errorMessage } from './errors';

function normaliseRef(ref: string, defaultKind: string): string {
  return stringifyEntityRef(
    parseEntityRef(ref, { defaultKind, defaultNamespace: 'default' }),
  );
}

function readRef(
  raw: unknown,
  required: string,
  normalise: (ref: string) => string,
): string {
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new InputError(`${required} is required.`);
  }
  try {
    return normalise(raw);
  } catch (e) {
    throw new InputError(
      `"${raw}" is not a usable entity reference: ${errorMessage(e)}`,
    );
  }
}

function readApiRef(raw: unknown): string {
  return readRef(raw, 'An API entity reference', ref =>
    normaliseRef(ref, 'API'),
  );
}

export function readOwnerRef(raw: unknown): string | undefined {
  if (raw === undefined || raw === null || raw === '') {
    return undefined;
  }
  return readRef(raw, 'An owner entity reference', ref =>
    normaliseRef(ref, 'Group'),
  );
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
