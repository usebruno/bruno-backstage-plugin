import { ApiBlueprint } from '@backstage/frontend-plugin-api';
import { createExtensionTester } from '@backstage/frontend-test-utils';
import { brunoApiRef } from './BrunoApi';
import { BrunoClient } from './BrunoClient';
import { brunoApi } from './extension';

describe('brunoApi extension', () => {
  it('creates a BrunoClient bound to the discovery and fetch APIs', async () => {
    const factory = createExtensionTester(brunoApi).get(
      ApiBlueprint.dataRefs.factory,
    );
    expect(factory.api).toBe(brunoApiRef);
    expect(Object.values(factory.deps).map(ref => ref.id)).toEqual([
      'core.discovery',
      'core.fetch',
    ]);

    const discoveryApi = {
      getBaseUrl: jest.fn().mockResolvedValue('http://backend/api/bruno'),
    };
    const fetchApi = {
      fetch: jest.fn().mockResolvedValue(new Response('[]', { status: 200 })),
    };
    const client = factory.factory({ discoveryApi, fetchApi });
    expect(client).toBeInstanceOf(BrunoClient);

    await (client as BrunoClient).listCollections();
    expect(discoveryApi.getBaseUrl).toHaveBeenCalledWith('bruno');
    expect(fetchApi.fetch).toHaveBeenCalledWith(
      'http://backend/api/bruno/collections',
      expect.anything(),
    );
  });
});
