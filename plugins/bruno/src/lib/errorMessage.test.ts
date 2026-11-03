import { ResponseError } from '@backstage/errors';
import { errorMessage } from './errorMessage';

describe('errorMessage', () => {
  it('reads the backend message from a ResponseError', async () => {
    const error = await ResponseError.fromResponse(
      new Response(
        JSON.stringify({
          error: { name: 'ConflictError', message: 'Already added.' },
          request: { method: 'POST', url: '/collections' },
          response: { statusCode: 409 },
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    expect(errorMessage(error)).toBe('Already added.');
  });

  it('reads the message of an Error', () => {
    expect(errorMessage(new Error('Boom'))).toBe('Boom');
  });

  it.each([
    ['plain', 'plain'],
    [42, '42'],
    [undefined, 'undefined'],
  ])('stringifies %p', (value, message) => {
    expect(errorMessage(value)).toBe(message);
  });
});
