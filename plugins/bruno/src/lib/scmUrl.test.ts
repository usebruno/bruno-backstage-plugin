import { collectionPathFromUrl, repoRootFromCollectionUrl } from './scmUrl';

describe('repoRootFromCollectionUrl', () => {
  it('keeps a bare repository url', () => {
    expect(repoRootFromCollectionUrl('https://github.com/o/r')).toBe(
      'https://github.com/o/r',
    );
  });

  it('strips the ref and path from GitHub tree urls', () => {
    expect(
      repoRootFromCollectionUrl(
        'https://github.com/o/r/tree/main/collections/Orders%20API',
      ),
    ).toBe('https://github.com/o/r');
  });

  it('strips the ref and path from Bitbucket src urls', () => {
    expect(
      repoRootFromCollectionUrl('https://bitbucket.org/t/r/src/main/api'),
    ).toBe('https://bitbucket.org/t/r');
  });

  it('keeps GitLab subgroups up to the "-" separator', () => {
    expect(
      repoRootFromCollectionUrl(
        'https://gitlab.com/group/sub/project/-/tree/main/collections',
      ),
    ).toBe('https://gitlab.com/group/sub/project');
  });

  it('returns the input when there is no owner and repo', () => {
    expect(repoRootFromCollectionUrl('https://github.com/o')).toBe(
      'https://github.com/o',
    );
    expect(repoRootFromCollectionUrl('not a url')).toBe('not a url');
  });
});

describe('collectionPathFromUrl', () => {
  it.each([
    [
      'https://github.com/o/r/tree/main/collections/orders',
      'collections/orders',
    ],
    ['https://github.com/o/r/blob/main/orders/bruno.json', 'orders/bruno.json'],
    ['https://bitbucket.org/o/r/src/main/orders', 'orders'],
    [
      'https://gitlab.com/group/sub/project/-/tree/main/api/orders',
      'api/orders',
    ],
    ['https://github.com/o/r/tree/main/my%20orders', 'my orders'],
  ])('reads the collection path from %s', (url, path) => {
    expect(collectionPathFromUrl(url)).toBe(path);
  });

  it.each([
    'https://github.com/o/r',
    'https://github.com/o/r/tree/main',
    'https://github.com/o/r/issues/main/x',
    'https://gitlab.com/group/project',
    'https://gitlab.com/group/project/-/issues/1',
    'not a url',
  ])('returns an empty path for %s', url => {
    expect(collectionPathFromUrl(url)).toBe('');
  });
});
