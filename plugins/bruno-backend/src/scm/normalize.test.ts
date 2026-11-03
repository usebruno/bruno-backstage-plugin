import {
  assertSingleSegmentRef,
  composePathStyleCollectionUrl,
  decodeSubpath,
  normalizePathStyleUrl,
  originPlusSegments,
  safeHost,
} from './normalize';
import { ParsedRepoUrl } from './types';

describe('normalize', () => {
  it('normalizes path-style urls', () => {
    expect(normalizePathStyleUrl(' https://GitHub.com//o/r/?x=1#y ')).toBe(
      'https://github.com/o/r',
    );
    expect(normalizePathStyleUrl('https://github.com/o/r.git')).toBe(
      'https://github.com/o/r.git',
    );
    expect(normalizePathStyleUrl('https://github.com/')).toBe(
      'https://github.com/',
    );
    expect(() => normalizePathStyleUrl('not a url')).toThrow();
  });

  it('keeps the origin plus the first segments', () => {
    expect(originPlusSegments('https://github.com/o/r/tree/main/x', 2)).toBe(
      'https://github.com/o/r',
    );
    expect(originPlusSegments('https://github.com/o', 2)).toBe(
      'https://github.com/o',
    );
    expect(originPlusSegments('not a url', 2)).toBe('not a url');
  });

  it('rejects a ref with a slash', () => {
    expect(() => assertSingleSegmentRef('main', 'GitHub')).not.toThrow();
    expect(() => assertSingleSegmentRef('feature/x', 'GitLab')).toThrow(
      'GitLab ref "feature/x" contains a slash',
    );
  });

  it('decodes each subpath segment', () => {
    expect(decodeSubpath('my%20pets/a%2Fb')).toBe('my pets/a/b');
    expect(decodeSubpath('')).toBe('');
  });

  it('returns the host or the input for an invalid url', () => {
    expect(safeHost('https://git.acme.io:8443/o/r')).toBe('git.acme.io:8443');
    expect(safeHost('not a url')).toBe('not a url');
  });
});

describe('composePathStyleCollectionUrl', () => {
  const parseRepoUrl = (url: string): ParsedRepoUrl => {
    const [owner, repo, , , ...rest] = new URL(url).pathname
      .split('/')
      .filter(Boolean);
    return { owner, repo, subpath: rest.join('/') };
  };
  const compose = (normalizedRepoUrl: string, prefix: string, ref = 'main') =>
    composePathStyleCollectionUrl({
      normalizedRepoUrl,
      rootPrefixWithinInput: prefix,
      ref,
      parseRepoUrl,
      view: 'tree',
      provider: 'GitHub',
    });

  it('returns the project url at the root', () => {
    expect(compose('https://github.com/o/r', '')).toBe(
      'https://github.com/o/r',
    );
    expect(compose('https://github.com/o/r', '', 'a/b')).toBe(
      'https://github.com/o/r',
    );
  });

  it('appends the view, ref and joined sub-prefix', () => {
    expect(compose('https://github.com/o/r', 'pets')).toBe(
      'https://github.com/o/r/tree/main/pets',
    );
    expect(compose('https://github.com/o/r/tree/main/api', 'pets')).toBe(
      'https://github.com/o/r/tree/main/api/pets',
    );
    expect(() => compose('https://github.com/o/r', 'pets', 'a/b')).toThrow(
      'contains a slash',
    );
  });
});
