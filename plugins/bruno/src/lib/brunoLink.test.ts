import { buildBrunoDeepLink } from './brunoLink';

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
