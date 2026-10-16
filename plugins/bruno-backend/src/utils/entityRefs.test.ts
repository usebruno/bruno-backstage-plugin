import { InputError } from '@backstage/errors';
import { readOptionalApiRefs, readOwnerRef } from './entityRefs';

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

  it.each([undefined, 1, '', '   '])('requires each entry: %p', raw => {
    expect(() => readOptionalApiRefs([raw])).toThrow(
      new InputError('An API entity reference is required.'),
    );
  });

  it('rejects an unparseable entry', () => {
    expect(() => readOptionalApiRefs(['api:default/'])).toThrow(
      /^"api:default\/" is not a usable entity reference: /,
    );
  });

  it('normalises and de-duplicates', () => {
    expect(readOptionalApiRefs([])).toEqual([]);
    expect(readOptionalApiRefs(['Pets', 'pets'])).toEqual(['api:default/pets']);
    expect(readOptionalApiRefs(['component:ops/X'])).toEqual([
      'component:ops/x',
    ]);
  });
});
