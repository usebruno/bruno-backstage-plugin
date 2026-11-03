import { test, expect } from '../../support/fixtures';

const docsPath = (name: string) => `/entities/default/${name}/docs`;

test.describe('Docs endpoint', () => {
  test('serves the docs page of a collection', async ({ backend }) => {
    const response = await backend.call('GET', docsPath('e2e-bru-collection'));

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/html');
    expect(response.headers()['content-security-policy']).toContain(
      `frame-ancestors 'self' ${backend.baseURL}`,
    );
    const html = await response.text();
    expect(html).toContain(
      '<title>E2E Bru Collection (config) - API Documentation</title>',
    );
    expect(html).toContain("mode: 'light'");
  });

  test('honours the dark theme', async ({ backend }) => {
    const response = await backend.call(
      'GET',
      `${docsPath('e2e-bru-collection')}?theme=dark`,
    );

    expect(response.status()).toBe(200);
    expect(await response.text()).toContain("mode: 'dark'");
  });

  for (const name of [
    'does-not-exist',
    'qa-no-manifest',
    'qa-broken-manifest',
  ]) {
    test(`returns 404 for ${name}`, async ({ backend }) => {
      const response = await backend.call('GET', docsPath(name));

      expect(response.status()).toBe(404);
    });
  }

  test('rejects requests without credentials', async ({ backend }) => {
    const response = await backend.call(
      'GET',
      docsPath('e2e-bru-collection'),
      undefined,
      false,
    );

    expect(response.status()).toBe(401);
  });
});
