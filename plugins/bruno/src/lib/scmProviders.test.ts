import { scmProviderFromUrl } from './scmProviders';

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
