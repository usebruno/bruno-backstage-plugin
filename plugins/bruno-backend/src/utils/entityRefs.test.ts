import { InputError } from '@backstage/errors';
import {
  normaliseApiRef,
  normaliseCollectionRef,
  readApiRef,
  readApiRefs,
  readCollectionRef,
  readOptionalApiRefs,
  readOwnerRef,
} from './entityRefs';

describe('normalise refs', () => {
  it('defaults kind and namespace and lowercases', () => {
    expect(normaliseApiRef('Pets')).toBe('api:default/pets');
    expect(normaliseApiRef('component:ops/X')).toBe('component:ops/x');
    expect(normaliseCollectionRef('Pets')).toBe('bruno:default/pets');
  });
});

describe('readApiRef', () => {
  it.each([undefined, 1, '', '   '])('requires a reference: %p', raw => {
    expect(() => readApiRef(raw)).toThrow(
      new InputError('An API entity reference is required.'),
    );
  });

  it('rejects an unparseable reference', () => {
    expect(() => readApiRef('api:default/')).toThrow(
      /^"api:default\/" is not a usable entity reference: /,
    );
  });

  it('normalises a valid reference', () => {
    expect(readApiRef('pets')).toBe('api:default/pets');
  });
});

describe('readCollectionRef', () => {
  it('requires and normalises a collection reference', () => {
    expect(() => readCollectionRef(undefined)).toThrow(
      'A Bruno collection entity reference is required.',
    );
    expect(readCollectionRef('Pets')).toBe('bruno:default/pets');
  });
});

describe('readOwnerRef', () => {
  it.each([undefined, null, ''])('treats %p as no owner', raw => {
    expect(readOwnerRef(raw)).toBeUndefined();
  });

  it('defaults to a group in the default namespace', () => {
    expect(readOwnerRef('Team-A')).toBe('group:default/team-a');
    expect(readOwnerRef('user:default/jane')).toBe('user:default/jane');
  });

  it('rejects a non-string or unparseable owner', () => {
    expect(() => readOwnerRef(5)).toThrow(
      'An owner entity reference is required.',
    );
    expect(() => readOwnerRef('group:default/')).toThrow(
      /is not a usable entity reference/,
    );
  });
});

describe('readApiRefs', () => {
  it.each([undefined, 'api:a', []])('requires a non-empty list: %p', raw => {
    expect(() => readApiRefs(raw)).toThrow(
      'At least one API entity reference is required.',
    );
  });

  it('normalises and de-duplicates', () => {
    expect(readApiRefs(['Pets', 'api:default/pets', 'cats'])).toEqual([
      'api:default/pets',
      'api:default/cats',
    ]);
  });
});

describe('readOptionalApiRefs', () => {
  it('treats undefined and null as empty', () => {
    expect(readOptionalApiRefs(undefined)).toEqual([]);
    expect(readOptionalApiRefs(null)).toEqual([]);
  });

  it('requires a list', () => {
    expect(() => readOptionalApiRefs('api:a')).toThrow(
      '`partOf` must be a list of API entity references.',
    );
  });

  it('normalises and de-duplicates', () => {
    expect(readOptionalApiRefs([])).toEqual([]);
    expect(readOptionalApiRefs(['Pets', 'pets'])).toEqual(['api:default/pets']);
  });
});
