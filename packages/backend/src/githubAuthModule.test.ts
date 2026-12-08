import { usernameWithGuestsGroup } from './githubAuthModule';

type Resolver = typeof usernameWithGuestsGroup;

const resolve = (username?: string) => {
  const ctx = { issueToken: jest.fn() };
  const info = { result: { fullProfile: { username } } };
  return {
    ctx,
    run: () =>
      usernameWithGuestsGroup(
        info as unknown as Parameters<Resolver>[0],
        ctx as unknown as Parameters<Resolver>[1],
      ),
  };
};

describe('usernameWithGuestsGroup', () => {
  it('issues a token owned by the user and the guests group', async () => {
    const { ctx, run } = resolve('octocat');
    await run();
    expect(ctx.issueToken).toHaveBeenCalledWith({
      claims: {
        sub: 'user:default/octocat',
        ent: ['user:default/octocat', 'group:default/guests'],
      },
    });
  });

  it('rejects when the profile has no username', async () => {
    const { ctx, run } = resolve();
    await expect(run()).rejects.toThrow(
      'GitHub user profile does not contain a username',
    );
    expect(ctx.issueToken).not.toHaveBeenCalled();
  });
});
