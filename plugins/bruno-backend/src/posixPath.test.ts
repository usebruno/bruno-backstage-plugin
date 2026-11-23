import { joinPosix, posixBaseName, posixDirname } from './posixPath';

describe('posixPath', () => {
  it('joins non-empty parts with a slash', () => {
    expect(joinPosix('a', '', 'b/c', '')).toBe('a/b/c');
    expect(joinPosix('', '')).toBe('');
    expect(joinPosix()).toBe('');
  });

  it('splits the directory and base name', () => {
    expect(posixDirname('a/b/c.bru')).toBe('a/b');
    expect(posixDirname('c.bru')).toBe('');
    expect(posixBaseName('a/b/c.bru')).toBe('c.bru');
    expect(posixBaseName('c.bru')).toBe('c.bru');
  });
});
