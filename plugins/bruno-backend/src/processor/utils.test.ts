import { Entity } from '@backstage/catalog-model';
import { ORIGIN_ANNOTATION } from '@usebruno/backstage-plugin-bruno-common';
import {
  deriveOrigin,
  keep,
  sameAnnotations,
  withOpenInBrunoLink,
} from './utils';

function entity(annotations?: Record<string, string>): Entity {
  return {
    apiVersion: 'usebruno.com/v1alpha1',
    kind: 'Bruno',
    metadata: { name: 'x', annotations },
  };
}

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

describe('withOpenInBrunoLink', () => {
  const url = 'https://github.com/o/r/tree/main/collections/api';
  const link = {
    url: `https://fetch.usebruno.com/?url=${encodeURIComponent(
      'https://github.com/o/r',
    )}`,
    title: 'Open in Bruno',
    icon: 'bruno',
    type: 'bruno',
  };

  it('adds the link when there are no links', () => {
    expect(withOpenInBrunoLink(url)).toEqual([link]);
  });

  it('appends the link after existing links', () => {
    const docs = { url: 'https://docs.example.com' };
    expect(withOpenInBrunoLink(url, [docs])).toEqual([docs, link]);
  });

  it('returns the same links when the url is already linked', () => {
    const links = [{ url: link.url, title: 'Bruno' }];
    expect(withOpenInBrunoLink(url, links)).toBe(links);
  });
});
