import { scmRequest } from './scmRequest';

const respond = (status: number, body?: unknown) =>
  jest.fn().mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
    }),
  );

const send = (fetch: jest.Mock, allowNotFound = false) =>
  scmRequest({
    fetch,
    label: 'GitHub',
    action: 'read o/r',
    url: 'https://api.github.com/repos/o/r',
    headers: {},
    allowNotFound,
  });

const failure = (fetch: jest.Mock): Promise<Error> =>
  send(fetch).then(
    () => {
      throw new Error('Expected the request to fail.');
    },
    (error: Error) => error,
  );

describe('scmRequest', () => {
  it('returns the parsed body', async () => {
    await expect(send(respond(200, { a: 1 }))).resolves.toEqual({ a: 1 });
  });

  it('returns undefined for an empty or 204 body', async () => {
    await expect(send(respond(204))).resolves.toBeUndefined();
  });

  it('returns undefined for an allowed 404', async () => {
    await expect(send(respond(404), true)).resolves.toBeUndefined();
  });

  it.each([
    [400, 'InputError'],
    [401, 'AuthenticationError'],
    [403, 'NotAllowedError'],
    [404, 'NotFoundError'],
    [409, 'ConflictError'],
    [422, 'ConflictError'],
    [429, 'ServiceUnavailableError'],
    [500, 'Error'],
  ])('maps HTTP %s to %s with the host message', async (status, name) => {
    const error = await failure(respond(status, { message: 'nope' }));
    expect(error.name).toBe(name);
    expect(error.message).toContain(
      `GitHub refused to read o/r (${status}: nope)`,
    );
  });

  it('reads a nested host error message', async () => {
    const error = await failure(
      respond(422, { error: { message: 'bad sha' } }),
    );
    expect(error.message).toContain('bad sha');
  });

  it('reports an unreachable host', async () => {
    const error = await failure(
      jest.fn().mockRejectedValue(new Error('ECONNRESET')),
    );
    expect(error.name).toBe('ServiceUnavailableError');
    expect(error.message).toContain('ECONNRESET');
  });

  it.each([
    [
      'a nested string error',
      { error: 'denied' },
      'GitHub refused to read o/r (500: denied).',
    ],
    [
      'a nested error without a message',
      { error: { code: 1 } },
      'GitHub refused to read o/r (500).',
    ],
    ['a body without a message', {}, 'GitHub refused to read o/r (500).'],
    ['a non-object body', 'oops', 'GitHub refused to read o/r (500).'],
  ])('reads %s', async (_label, body, message) => {
    const error = await failure(respond(500, body));
    expect(error.message).toBe(message);
  });

  it('ignores a body that is not JSON', async () => {
    const error = await failure(
      jest.fn().mockResolvedValue(new Response('<html>', { status: 502 })),
    );
    expect(error.message).toBe('GitHub refused to read o/r (502).');
  });

  it('reports a non-Error rejection', async () => {
    const error = await failure(jest.fn().mockRejectedValue('offline'));
    expect(error.message).toContain('offline');
  });
});
