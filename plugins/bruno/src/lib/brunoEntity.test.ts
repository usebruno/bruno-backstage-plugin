import { Entity } from '@backstage/catalog-model';
import { collectionDocs, entityTitle, sourceUrl, version } from './brunoEntity';

const bruno = (metadata: object = {}, spec: object = {}): Entity => ({
  apiVersion: 'usebruno.com/v1alpha1',
  kind: 'Bruno',
  metadata: { name: 'collection', ...metadata },
  spec: { type: 'collection', ...spec },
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

describe('entityTitle', () => {
  it('returns the title', () => {
    expect(entityTitle(bruno({ title: 'Orders' }))).toBe('Orders');
  });

  it('falls back to the name', () => {
    expect(entityTitle(bruno())).toBe('collection');
  });
});

describe('collectionDocs', () => {
  it.each([
    ['a docs string', 'docs: "# Orders"\n', '# Orders'],
    ['docs content', 'docs:\n  content: "# Orders"\n', '# Orders'],
  ])('reads %s from the definition', (_label, definition, docs) => {
    expect(collectionDocs(bruno({}, { definition }))).toBe(docs);
  });

  it.each([
    ['no definition', undefined],
    ['no docs', 'opencollection: 1.0.0\n'],
    ['blank docs', 'docs: "   "\n'],
    ['blank docs content', 'docs:\n  content: ""\n'],
    ['non-string docs', 'docs: 42\n'],
    ['invalid YAML', 'docs: [unclosed\n'],
  ])('returns undefined for %s', (_label, definition) => {
    expect(collectionDocs(bruno({}, { definition }))).toBeUndefined();
  });
});
