import { validateEntityName, validateEntityTitle } from './entityName';

describe('validateEntityName', () => {
  it('accepts a valid name', () => {
    expect(validateEntityName('orders-api')).toBeUndefined();
  });

  it.each(['', '-orders', 'orders-', 'has space', 'a'.repeat(64)])(
    'rejects %p',
    name => {
      expect(validateEntityName(name)).toEqual(expect.any(String));
    },
  );
});

describe('validateEntityTitle', () => {
  it('accepts a title', () => {
    expect(validateEntityTitle('Orders API (v2)')).toBeUndefined();
  });

  it('requires a non-blank title', () => {
    expect(validateEntityTitle('   ')).toBe('A display title is required.');
  });

  it('caps the title at 255 characters', () => {
    expect(validateEntityTitle('a'.repeat(255))).toBeUndefined();
    expect(validateEntityTitle('a'.repeat(256))).toBe(
      'A title is at most 255 characters.',
    );
  });
});
