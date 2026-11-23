import {
  isBrunoManifest,
  isOpenCollectionManifest,
  selectCollectionFiles,
} from './treeFilter';

describe('selectCollectionFiles', () => {
  it('keeps collection files, drops the rest and sorts', () => {
    expect(
      selectCollectionFiles([
        'requests/b.bru',
        'bruno.json',
        'environments/dev.yml',
        'specs/openapi.yaml',
        'docs/README.md',
        'Readme.MD',
        'notes.md',
        'src/index.ts',
        'image.png',
        'a.bru',
      ]),
    ).toEqual([
      'Readme.MD',
      'a.bru',
      'bruno.json',
      'docs/README.md',
      'environments/dev.yml',
      'requests/b.bru',
      'specs/openapi.yaml',
    ]);
  });

  it('keeps yaml files at or below OpenCollection folders', () => {
    expect(
      selectCollectionFiles(
        new Set([
          'api/opencollection.yml',
          'api/users/get.yaml',
          'other/list.yaml',
          'api.txt',
        ]),
      ),
    ).toEqual([
      'api/opencollection.yml',
      'api/users/get.yaml',
      'other/list.yaml',
    ]);
  });

  it('returns nothing for an empty tree', () => {
    expect(selectCollectionFiles([])).toEqual([]);
  });
});

describe('manifest matchers', () => {
  it('matches root and nested OpenCollection manifests only', () => {
    expect(isOpenCollectionManifest('opencollection.yml')).toBe(true);
    expect(isOpenCollectionManifest('a/b/opencollection.yml')).toBe(true);
    expect(isOpenCollectionManifest('xopencollection.yml')).toBe(false);
    expect(isOpenCollectionManifest('opencollection.yaml')).toBe(false);
  });

  it('matches root and nested bruno.json only', () => {
    expect(isBrunoManifest('bruno.json')).toBe(true);
    expect(isBrunoManifest('a/bruno.json')).toBe(true);
    expect(isBrunoManifest('xbruno.json')).toBe(false);
    expect(isBrunoManifest('a/xbruno.json')).toBe(false);
    expect(isBrunoManifest('bruno.json.bak')).toBe(false);
  });
});
