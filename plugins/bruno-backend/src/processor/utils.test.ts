import { Entity } from '@backstage/catalog-model';
import {
  deriveOrigin,
  errorMessage,
  keep,
  ORIGIN_ANNOTATION,
  ORIGINS,
  readRuntimePartOf,
  RUNTIME_PART_OF_ANNOTATION,
  sameAnnotations,
} from './utils';

function entity(annotations?: Record<string, string>): Entity {
  return {
    apiVersion: 'usebruno.com/v1alpha1',
    kind: 'Bruno',
    metadata: { name: 'x', annotations },
  };
}

describe('readRuntimePartOf', () => {
  it('returns an empty list without the annotation', () => {
    expect(readRuntimePartOf(entity())).toEqual([]);
    expect(readRuntimePartOf(entity({}))).toEqual([]);
  });

  it('splits, trims and drops empty refs', () => {
    expect(
      readRuntimePartOf(
        entity({ [RUNTIME_PART_OF_ANNOTATION]: ' api:a , ,api:b,' }),
      ),
    ).toEqual(['api:a', 'api:b']);
  });
});

describe('deriveOrigin', () => {
  it('keeps a known declared origin', () => {
    expect(deriveOrigin(entity({ [ORIGIN_ANNOTATION]: 'config' }))).toBe(
      'config',
    );
  });

  it('ignores an unknown declared origin', () => {
    expect(deriveOrigin(entity({ [ORIGIN_ANNOTATION]: 'discovery' }))).toBe(
      'descriptor',
    );
  });

  it('uses file for file locations and descriptor otherwise', () => {
    expect(deriveOrigin(entity(), { type: 'file', target: '/x' })).toBe('file');
    expect(deriveOrigin(entity(), { type: 'url', target: 'https://x' })).toBe(
      'descriptor',
    );
    expect(deriveOrigin(entity())).toBe('descriptor');
  });
});

describe('keep', () => {
  it('keeps non-blank strings only', () => {
    expect(keep(' a ')).toBe(' a ');
    expect(keep('  ')).toBeUndefined();
    expect(keep(1)).toBeUndefined();
    expect(keep(undefined)).toBeUndefined();
  });
});

describe('sameAnnotations', () => {
  it('compares keys and values', () => {
    expect(sameAnnotations({ a: '1' }, { a: '1' })).toBe(true);
    expect(sameAnnotations({ a: '1' }, { a: '2' })).toBe(false);
    expect(sameAnnotations({ a: '1' }, { a: '1', b: '2' })).toBe(false);
    expect(sameAnnotations({}, {})).toBe(true);
  });
});

describe('errorMessage', () => {
  it('prefers the error message and stringifies anything else', () => {
    expect(errorMessage(new Error('boom'))).toBe('boom');
    expect(errorMessage('plain')).toBe('plain');
    expect(errorMessage(undefined)).toBe('undefined');
  });
});

describe('ORIGINS', () => {
  it('lists the supported origins', () => {
    expect(ORIGINS).toEqual(['descriptor', 'config', 'ui', 'file']);
  });
});
