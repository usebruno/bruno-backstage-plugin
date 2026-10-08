import { AuthService, DiscoveryService } from '@backstage/backend-plugin-api';
import { createRuntimeLinkReader } from './runtimeLinks';

const credentials = { $$type: '@backstage/BackstageCredentials' };
const PETS = 'bruno:default/pets';

function setup() {
  const discovery = {
    getBaseUrl: jest.fn().mockResolvedValue('http://backend/api/bruno'),
    getExternalBaseUrl: jest.fn(),
  } as unknown as DiscoveryService & { getBaseUrl: jest.Mock };
  const auth = {
    getOwnServiceCredentials: jest.fn().mockResolvedValue(credentials),
    getPluginRequestToken: jest.fn().mockResolvedValue({ token: 'secret' }),
  } as unknown as AuthService & { getPluginRequestToken: jest.Mock };
  const fetchMock = jest.spyOn(global, 'fetch');
  const reader = createRuntimeLinkReader({ discovery, auth });
  return { reader, discovery, auth, fetchMock };
}

function respond(body: unknown, ok = true) {
  return {
    ok,
    status: 503,
    statusText: 'Service Unavailable',
    json: async () => body,
  } as Response;
}

afterEach(() => jest.restoreAllMocks());

describe('createRuntimeLinkReader', () => {
  it('asks for one collection with a plugin token', async () => {
    const { reader, discovery, auth, fetchMock } = setup();
    fetchMock.mockResolvedValue(respond({ apiRefs: ['api:default/a'] }));
    await expect(reader.refsFor(PETS)).resolves.toEqual(['api:default/a']);
    expect(discovery.getBaseUrl).toHaveBeenCalledWith('bruno');
    expect(auth.getPluginRequestToken).toHaveBeenCalledWith({
      onBehalfOf: credentials,
      targetPluginId: 'bruno',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://backend/api/bruno/links?collection=bruno%3Adefault%2Fpets',
      {
        headers: { Authorization: 'Bearer secret' },
        signal: expect.any(AbortSignal),
      },
    );
  });

  it('drops invalid refs, dedupes and sorts', async () => {
    const { reader, fetchMock } = setup();
    fetchMock.mockResolvedValue(
      respond({
        apiRefs: [
          'api:default/b',
          null,
          5,
          ' ',
          'api:default/a',
          'api:default/b',
        ],
      }),
    );
    await expect(reader.refsFor(PETS)).resolves.toEqual([
      'api:default/a',
      'api:default/b',
    ]);
  });

  it('throws with the status only on a non-ok response', async () => {
    const { reader, fetchMock } = setup();
    fetchMock.mockResolvedValue(respond(undefined, false));
    await expect(reader.refsFor(PETS)).rejects.toThrow(
      'GET /links failed with 503 Service Unavailable',
    );
  });

  it.each([null, 'text', {}, { apiRefs: 'x' }])(
    'throws when the body has no apiRefs array: %p',
    async body => {
      const { reader, fetchMock } = setup();
      fetchMock.mockResolvedValue(respond(body));
      await expect(reader.refsFor(PETS)).rejects.toThrow(
        'GET /links returned a body with no `apiRefs` array',
      );
    },
  );
});
