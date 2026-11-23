import { openInBruno } from './brunoLink';

describe('openInBruno', () => {
  const open = jest.spyOn(window, 'open').mockImplementation(() => null);

  afterEach(() => open.mockClear());
  afterAll(() => open.mockRestore());

  it('opens Bruno fetch at the encoded repository root in a new tab', () => {
    openInBruno('https://github.com/o/r/tree/main/collections/api');
    expect(open).toHaveBeenCalledWith(
      `https://fetch.usebruno.com/?url=${encodeURIComponent(
        'https://github.com/o/r',
      )}`,
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('does nothing without a source url', () => {
    openInBruno(undefined);
    openInBruno('');
    expect(open).not.toHaveBeenCalled();
  });
});
