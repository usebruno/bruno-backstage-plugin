import { AuthService, DiscoveryService } from '@backstage/backend-plugin-api';
import { createStoreCollectionReader } from './storedCollection';

const credentials = { $$type: '@backstage/BackstageCredentials' };

function setup(response: { ok?: boolean; body?: unknown } = {}) {
  const discovery = {
    getBaseUrl: jest.fn().mockResolvedValue('http://backend/api/bruno'),
    getExternalBaseUrl: jest.fn(),
  } as unknown as DiscoveryService & { getBaseUrl: jest.Mock };
  const auth = {
    getOwnServiceCredentials: jest.fn().mockResolvedValue(credentials),
    getPluginRequestToken: jest.fn().mockResolvedValue({ token: 'secret' }),
  } as unknown as AuthService & { getPluginRequestToken: jest.Mock };
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: response.ok ?? true,
    status: 503,
    statusText: 'Service Unavailable',
    json: async () => response.body,
  } as Response);
  const reader = createStoreCollectionReader({ discovery, auth });
  return { reader, discovery, auth, fetchMock };
}

afterEach(() => jest.restoreAllMocks());

describe('createStoreCollectionReader', () => {
  it('calls the bruno plugin with a plugin token', async () => {
    const { reader, discovery, auth, fetchMock } = setup({
      body: { collections: [] },
    });
    await expect(reader.list()).resolves.toEqual([]);
    expect(discovery.getBaseUrl).toHaveBeenCalledWith('bruno');
    expect(auth.getPluginRequestToken).toHaveBeenCalledWith({
      onBehalfOf: credentials,
      targetPluginId: 'bruno',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://backend/api/bruno/collections',
      {
        headers: { Authorization: 'Bearer secret' },
        signal: expect.any(AbortSignal),
      },
    );
  });

  it('throws with the status only on a non-ok response', async () => {
    const { reader } = setup({ ok: false });
    await expect(reader.list()).rejects.toThrow(
      'GET /collections failed with 503 Service Unavailable',
    );
  });

  it.each([null, 'text', {}, { collections: 'x' }])(
    'throws when the body has no collections array: %p',
    async body => {
      const { reader } = setup({ body });
      await expect(reader.list()).rejects.toThrow(
        'GET /collections returned a body with no `collections` array',
      );
    },
  );

  it('keeps full rows', async () => {
    const row = {
      name: 'pets',
      title: 'Pets',
      url: 'https://x/pets',
      owner: 'group:team',
      partOf: ['api:pets'],
    };
    const { reader } = setup({
      body: {
        collections: [
          { ...row, createdBy: 'user:default/a', createdAt: '2026-01-01' },
        ],
      },
    });
    await expect(reader.list()).resolves.toEqual([row]);
  });

  it('defaults optional fields of the wrong type', async () => {
    const { reader } = setup({
      body: {
        collections: [
          {
            name: 'pets',
            url: 'https://x/pets',
            title: '',
            owner: 'group:team',
            partOf: ['api:a', 1],
          },
          {
            name: 'cats',
            url: 'https://x/cats',
            owner: 'group:team',
            partOf: 'api:a',
          },
        ],
      },
    });
    await expect(reader.list()).resolves.toEqual([
      {
        name: 'pets',
        url: 'https://x/pets',
        owner: 'group:team',
        partOf: [],
      },
      {
        name: 'cats',
        url: 'https://x/cats',
        owner: 'group:team',
        partOf: [],
      },
    ]);
  });

  it('drops rows without a usable name, url or owner', async () => {
    const { reader } = setup({
      body: {
        collections: [
          null,
          'x',
          { url: 'https://x', owner: 'group:team' },
          { name: '', url: 'https://x', owner: 'group:team' },
          { name: 'a', owner: 'group:team' },
          { name: 'a', url: '', owner: 'group:team' },
          { name: 'a', url: 'https://x/a' },
          { name: 'a', url: 'https://x/a', owner: '' },
          { name: 'a', url: 'https://x/a', owner: 5 },
          { name: 'ok', url: 'https://x/ok', owner: 'group:team' },
        ],
      },
    });
    const rows = await reader.list();
    expect(rows.map(r => r.name)).toEqual(['ok']);
  });
});
