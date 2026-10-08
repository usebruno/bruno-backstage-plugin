import { Entity } from '@backstage/catalog-model';
import { sourceUrl, version } from './brunoEntity';

const bruno = (metadata: object = {}, spec: object = {}): Entity => ({
  apiVersion: 'usebruno.com/v1alpha1',
  kind: 'Bruno',
  metadata: { name: 'collection', ...metadata },
  spec: { type: 'bruno-collection', ...spec },
});

describe('sourceUrl', () => {
  it('returns the collection url from spec', () => {
    expect(sourceUrl(bruno({}, { url: 'https://github.com/o/r' }))).toBe(
      'https://github.com/o/r',
    );
  });

  it('returns undefined when the url is missing, empty or not a string', () => {
    expect(sourceUrl(bruno())).toBeUndefined();
    expect(sourceUrl(bruno({}, { url: '' }))).toBeUndefined();
    expect(sourceUrl(bruno({}, { url: 42 }))).toBeUndefined();
  });
});

describe('version', () => {
  it('reads the version from metadata', () => {
    expect(version(bruno({ version: '1.2.0' }))).toBe('1.2.0');
  });

  it('ignores a version under spec', () => {
    expect(version(bruno({}, { version: '9.9.9' }))).toBe('');
  });

  it('returns an empty string when no version is set', () => {
    expect(version(bruno())).toBe('');
  });
});
