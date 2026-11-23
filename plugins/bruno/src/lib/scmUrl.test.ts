import { repoRootFromCollectionUrl } from './scmUrl';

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

  it('keeps a bare GitLab project url', () => {
    expect(repoRootFromCollectionUrl('https://gitlab.com/group/project')).toBe(
      'https://gitlab.com/group/project',
    );
  });

  it('returns the input when there is no owner and repo', () => {
    expect(repoRootFromCollectionUrl('https://github.com/o')).toBe(
      'https://github.com/o',
    );
    expect(repoRootFromCollectionUrl('not a url')).toBe('not a url');
  });
});
