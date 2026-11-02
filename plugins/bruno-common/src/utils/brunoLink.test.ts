import {
  buildBrunoDeepLink,
  repoRootFromCollectionUrl,
  scmProviderFromUrl,
} from './brunoLink';

describe('scmProviderFromUrl', () => {
  it.each([
    ['https://github.com/o/r', 'github'],
    ['https://gitlab.com/g/p', 'gitlab'],
    ['https://bitbucket.org/t/r', 'bitbucket'],
    ['https://gitlab.example.com/g/p', 'gitlab'],
    ['https://bitbucket.corp.net/t/r', 'bitbucket'],
    ['https://github.example.com/o/r', 'github'],
    ['https://code.mygitlab.io/g/p', 'gitlab'],
  ])('detects %s as %s', (url, id) => {
    expect(scmProviderFromUrl(url)?.id).toBe(id);
  });

  it('is case-insensitive on the host', () => {
    expect(scmProviderFromUrl('https://GitHub.com/o/r')?.id).toBe('github');
  });

  it('returns undefined for unknown hosts and invalid urls', () => {
    expect(scmProviderFromUrl('https://git.example.com/o/r')).toBeUndefined();
    expect(scmProviderFromUrl('not a url')).toBeUndefined();
  });
});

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

describe('buildBrunoDeepLink', () => {
  it('points Bruno fetch at the encoded repository root', () => {
    expect(
      buildBrunoDeepLink('https://github.com/o/r/tree/main/collections/api'),
    ).toBe(
      `https://fetch.usebruno.com/?url=${encodeURIComponent(
        'https://github.com/o/r',
      )}`,
    );
  });
});
