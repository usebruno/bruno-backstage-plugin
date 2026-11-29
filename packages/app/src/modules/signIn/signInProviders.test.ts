import { githubAuthApiRef } from '@backstage/frontend-plugin-api';
import { getSignInProviders } from './signInProviders';

const github = {
  id: 'github-auth-provider',
  title: 'GitHub',
  message: 'Sign in using GitHub',
  apiRef: githubAuthApiRef,
};

describe('getSignInProviders', () => {
  it.each([
    [undefined, []],
    [['guest'], ['guest']],
    [['github'], [github]],
    [
      ['github', 'guest'],
      [github, 'guest'],
    ],
    [[], []],
  ])('maps %j to the configured providers', (ids, expected) => {
    expect(getSignInProviders(ids)).toEqual(expected);
  });
});
