import { BrunoClient } from './BrunoClient';

const BASE_URL = 'http://backend/api/bruno';

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    statusText: String(status),
    headers: { 'Content-Type': 'application/json' },
  });

const errorResponse = (status: number, name: string, message: string) =>
  jsonResponse(status, {
    error: { name, message },
    request: { method: 'GET', url: '/' },
    response: { statusCode: status },
  });

const setup = (response: Response = jsonResponse(200, {})) => {
  const fetch = jest.fn().mockResolvedValue(response);
  const client = new BrunoClient({
    discoveryApi: { getBaseUrl: jest.fn().mockResolvedValue(BASE_URL) },
    fetchApi: { fetch },
  });
  return { client, fetch };
};

const responseError = (status: number, name: string, message: string) =>
  expect.objectContaining({
    name: 'ResponseError',
    statusCode: status,
    cause: expect.objectContaining({ name, message }),
  });

describe('BrunoClient', () => {
  describe('probeCollection', () => {
    it('posts the trimmed url to the probe endpoint', async () => {
      const { client, fetch } = setup(
        jsonResponse(200, { found: false, reason: 'no-manifest' }),
      );
      await client.probeCollection('  https://github.com/o/r  ');
      expect(fetch).toHaveBeenCalledWith(`${BASE_URL}/collections/probe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: 'https://github.com/o/r' }),
      });
    });

    it('rejects an empty url without calling the backend', async () => {
      const { client, fetch } = setup();
      await expect(client.probeCollection('   ')).rejects.toThrow(
        'A collection url is required.',
      );
      expect(fetch).not.toHaveBeenCalled();
    });

    it('returns a found manifest', async () => {
      const body = {
        found: true,
        format: 'bru',
        manifestPath: 'bruno.json',
        name: 'Orders',
      };
      const { client } = setup(jsonResponse(200, body));
      await expect(
        client.probeCollection('https://github.com/o/r'),
      ).resolves.toEqual(body);
    });

    it('returns no-manifest', async () => {
      const body = { found: false, reason: 'no-manifest' };
      const { client } = setup(jsonResponse(200, body));
      await expect(
        client.probeCollection('https://github.com/o/r'),
      ).resolves.toEqual(body);
    });

    it('returns an unreadable result sent with HTTP 400', async () => {
      const body = { found: false, reason: 'unreadable', message: 'Not Found' };
      const { client } = setup(jsonResponse(400, body));
      await expect(
        client.probeCollection('https://github.com/o/r'),
      ).resolves.toEqual(body);
    });

    it.each([
      [400, 'InputError', 'A collection url is required.'],
      [401, 'AuthenticationError', 'Missing credentials'],
      [403, 'NotAllowedError', 'You are not allowed to add Bruno collections.'],
      [500, 'Error', 'Boom'],
    ])(
      'throws the backend error for HTTP %s',
      async (status, name, message) => {
        const { client } = setup(errorResponse(status, name, message));
        await expect(
          client.probeCollection('https://github.com/o/r'),
        ).rejects.toEqual(responseError(status, name, message));
      },
    );
  });

  describe('listCollections', () => {
    it('gets the collections', async () => {
      const body = { collections: [], refreshSeconds: 120 };
      const { client, fetch } = setup(jsonResponse(200, body));
      await expect(client.listCollections()).resolves.toEqual(body);
      expect(fetch).toHaveBeenCalledWith(`${BASE_URL}/collections`, {
        method: 'GET',
      });
    });

    it('throws the backend error', async () => {
      const { client } = setup(
        errorResponse(401, 'AuthenticationError', 'Missing credentials'),
      );
      await expect(client.listCollections()).rejects.toEqual(
        responseError(401, 'AuthenticationError', 'Missing credentials'),
      );
    });
  });

  describe('addCollection', () => {
    const request = {
      name: 'orders',
      title: 'Orders',
      url: 'https://github.com/o/r',
      owner: 'group:default/team',
      partOf: ['api:default/orders'],
    };

    it('posts the collection', async () => {
      const body = {
        name: 'orders',
        title: 'Orders',
        namespace: 'default',
        entityRef: 'bruno:default/orders',
        url: 'https://github.com/o/r',
        refreshSeconds: 120,
      };
      const { client, fetch } = setup(jsonResponse(201, body));
      await expect(client.addCollection(request)).resolves.toEqual(body);
      expect(fetch).toHaveBeenCalledWith(`${BASE_URL}/collections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
    });

    it.each([
      [400, 'InputError', 'An entity name is required.'],
      [403, 'NotAllowedError', 'You are not allowed to add Bruno collections.'],
      [
        409,
        'ConflictError',
        'A collection named "orders" has already been added.',
      ],
    ])(
      'throws the backend error for HTTP %s',
      async (status, name, message) => {
        const { client } = setup(errorResponse(status, name, message));
        await expect(client.addCollection(request)).rejects.toEqual(
          responseError(status, name, message),
        );
      },
    );
  });

  describe('deleteCollection', () => {
    it('deletes the collection by name', async () => {
      const body = { deleted: true, name: 'orders', refreshSeconds: 120 };
      const { client, fetch } = setup(jsonResponse(200, body));
      await expect(client.deleteCollection('orders')).resolves.toEqual(body);
      expect(fetch).toHaveBeenCalledWith(`${BASE_URL}/collections/orders`, {
        method: 'DELETE',
      });
    });

    it('encodes the name in the path', async () => {
      const { client, fetch } = setup(jsonResponse(200, {}));
      await client.deleteCollection('a/b c');
      expect(fetch.mock.calls[0][0]).toBe(`${BASE_URL}/collections/a%2Fb%20c`);
    });

    it('throws the backend error', async () => {
      const { client } = setup(
        errorResponse(404, 'NotFoundError', 'No collection named "orders".'),
      );
      await expect(client.deleteCollection('orders')).rejects.toEqual(
        responseError(404, 'NotFoundError', 'No collection named "orders".'),
      );
    });
  });

  describe('linkApis', () => {
    const request = {
      collectionRef: 'bruno:default/orders',
      apiRefs: ['api:default/orders'],
    };

    it('posts the links', async () => {
      const body = { linked: true, ...request, refreshRequested: true };
      const { client, fetch } = setup(jsonResponse(201, body));
      await expect(client.linkApis(request)).resolves.toEqual(body);
      expect(fetch).toHaveBeenCalledWith(`${BASE_URL}/links`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
    });

    it('throws the backend error', async () => {
      const { client } = setup(
        errorResponse(409, 'ConflictError', 'Already linked.'),
      );
      await expect(client.linkApis(request)).rejects.toEqual(
        responseError(409, 'ConflictError', 'Already linked.'),
      );
    });
  });

  describe('unlinkApi', () => {
    const request = {
      collectionRef: 'bruno:default/orders',
      apiRef: 'api:default/orders',
    };

    it('deletes the link using query parameters', async () => {
      const body = {
        unlinked: true,
        collectionRef: request.collectionRef,
        apiRefs: [request.apiRef],
        refreshRequested: true,
      };
      const { client, fetch } = setup(jsonResponse(200, body));
      await expect(client.unlinkApi(request)).resolves.toEqual(body);
      const [url, init] = fetch.mock.calls[0];
      const query = new URL(url).searchParams;
      expect(url.startsWith(`${BASE_URL}/links?`)).toBe(true);
      expect(query.get('collection')).toBe(request.collectionRef);
      expect(query.get('api')).toBe(request.apiRef);
      expect(init).toMatchObject({ method: 'DELETE' });
    });

    it('throws the backend error', async () => {
      const { client } = setup(
        errorResponse(404, 'NotFoundError', 'Not linked.'),
      );
      await expect(client.unlinkApi(request)).rejects.toEqual(
        responseError(404, 'NotFoundError', 'Not linked.'),
      );
    });
  });

  describe('getDocsUrl', () => {
    it('builds the docs url with the theme', async () => {
      const { client, fetch } = setup();
      await expect(
        client.getDocsUrl('default', 'orders', 'dark'),
      ).resolves.toBe(`${BASE_URL}/entities/default/orders/docs?theme=dark`);
      expect(fetch).not.toHaveBeenCalled();
    });

    it('encodes the namespace and name', async () => {
      const { client } = setup();
      await expect(client.getDocsUrl('my ns', 'a/b', 'light')).resolves.toBe(
        `${BASE_URL}/entities/my%20ns/a%2Fb/docs?theme=light`,
      );
    });

    it('omits the theme when none is given', async () => {
      const { client } = setup();
      await expect(client.getDocsUrl('default', 'orders')).resolves.toBe(
        `${BASE_URL}/entities/default/orders/docs`,
      );
    });
  });

  describe('createPullRequest', () => {
    const request = {
      collectionUrl: 'https://github.com/o/r/tree/main/pets',
      token: 'secret',
      name: 'pets',
      title: 'Pets',
      partOf: [],
      filename: 'catalog-info.yaml',
      pullRequest: { title: 'Add pets', description: '' },
    };

    it('posts the request to the pull-request endpoint', async () => {
      const body = {
        provider: 'github',
        link: 'https://github.com/o/r/pull/7',
        number: 7,
        branch: 'bruno/add-pets-abcd1234',
        baseBranch: 'main',
        path: 'catalog-info.yaml',
        locationRegistered: true,
      };
      const { client, fetch } = setup(jsonResponse(201, body));
      await expect(client.createPullRequest(request)).resolves.toEqual(body);
      expect(fetch).toHaveBeenCalledWith(
        `${BASE_URL}/collections/pull-requests`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(request),
        },
      );
    });

    it('throws the backend error', async () => {
      const { client } = setup(
        errorResponse(409, 'ConflictError', 'catalog-info.yaml already exists'),
      );
      await expect(client.createPullRequest(request)).rejects.toEqual(
        responseError(409, 'ConflictError', 'catalog-info.yaml already exists'),
      );
    });
  });
});
