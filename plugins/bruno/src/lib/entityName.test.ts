import { mockApis } from '@backstage/frontend-test-utils';
import { validateEntityName, validateEntityTitle } from './entityName';
import { brunoTranslationRef } from '../translation';

const translation = mockApis.translation().getTranslation(brunoTranslationRef);
if (!translation.ready) {
  throw new Error('Bruno translations are not ready');
}
const { t } = translation;

describe('validateEntityName', () => {
  it('accepts a valid name', () => {
    expect(validateEntityName('orders-api', t)).toBeUndefined();
  });

  it.each(['', '-orders', 'orders-', 'has space', 'a'.repeat(64)])(
    'rejects %p',
    name => {
      expect(validateEntityName(name, t)).toEqual(expect.any(String));
    },
  );
});

describe('validateEntityTitle', () => {
  it('accepts a title', () => {
    expect(validateEntityTitle('Orders API (v2)', t)).toBeUndefined();
  });

  it('requires a non-blank title', () => {
    expect(validateEntityTitle('   ', t)).toBe('A display title is required.');
  });

  it('caps the title at 255 characters', () => {
    expect(validateEntityTitle('a'.repeat(255), t)).toBeUndefined();
    expect(validateEntityTitle('a'.repeat(256), t)).toBe(
      'A title is at most 255 characters.',
    );
  });
});
