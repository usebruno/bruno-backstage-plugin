import { buildBrunoDeepLink, openInBruno } from './brunoLink';

const deepLink = `https://fetch.usebruno.com/?url=${encodeURIComponent(
  'https://github.com/o/r',
)}`;

describe('buildBrunoDeepLink', () => {
  it('points Bruno fetch at the encoded repository root', () => {
    expect(
      buildBrunoDeepLink('https://github.com/o/r/tree/main/collections/api'),
    ).toBe(deepLink);
  });
});

describe('openInBruno', () => {
  const open = jest.spyOn(window, 'open').mockImplementation(() => null);

  afterEach(() => open.mockClear());
  afterAll(() => open.mockRestore());

  it('opens the Bruno deep link in a new tab', () => {
    openInBruno('https://github.com/o/r/tree/main/api');
    expect(open).toHaveBeenCalledWith(
      deepLink,
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('does nothing without a source url', () => {
    openInBruno(undefined);
    expect(open).not.toHaveBeenCalled();
  });
});
