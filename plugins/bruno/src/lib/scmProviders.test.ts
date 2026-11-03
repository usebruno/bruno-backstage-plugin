import { mockApis } from '@backstage/frontend-test-utils';
import { brunoTranslationRef } from '../translation';
import { scmProviderFromUrl, validateScmRepoUrl } from './scmProviders';

const translation = mockApis.translation().getTranslation(brunoTranslationRef);
if (!translation.ready) {
  throw new Error('Bruno translations are not ready');
}
const { t } = translation;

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

describe('validateScmRepoUrl', () => {
  it.each([
    ['not a url', 'Enter a valid URL.'],
    [
      'https://example.com/o/r',
      'Enter a GitHub, GitLab, or Bitbucket repository URL.',
    ],
    [
      'https://github.com/o/r/blob/main/bruno.json',
      'Enter a repository URL, not a file (/blob/) URL.',
    ],
    [
      'https://github.com/o',
      'URL must include owner and repository (owner/repo).',
    ],
    [
      'https://bitbucket.org/o',
      'URL must include owner and repository (owner/repo).',
    ],
    [
      'https://gitlab.com/group',
      'URL must include a group and project (group/project).',
    ],
  ])('rejects %s', (url, message) => {
    expect(validateScmRepoUrl(url, t)).toBe(message);
  });

  it.each([
    'https://github.com/o/r',
    'https://github.com/o/r/tree/main/orders',
    'https://gitlab.com/group/sub/project/-/tree/main/orders',
    'https://bitbucket.org/o/r/src/main/orders',
    'https://gitlab.example.com/group/project',
  ])('accepts %s', url => {
    expect(validateScmRepoUrl(url, t)).toBeUndefined();
  });
});
