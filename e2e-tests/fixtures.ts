import {
  test as base,
  expect,
  type APIRequestContext,
  type Page,
} from '@playwright/test';

export { expect };

export const BACKEND_URL =
  process.env.PLAYWRIGHT_BACKEND_URL ?? 'http://localhost:7007';

export const SEEDED_COLLECTIONS = [
  'API Testing Practices Collection',
  'Bruno E2E Demo Collection',
  'GitHub API Collection',
  'Orders Collection',
  'SCIM Provisioning Collection',
  'Sarvam AI Collection',
];

export const SCIM_COLLECTION_URL =
  'https://github.com/bruno-collections/bruno-scim-api-collection/tree/main/scim-collection';

export const REPO_ROOT_WITHOUT_MANIFEST =
  'https://github.com/bruno-collections/openapi-sync-ws';

export interface NewCollection {
  name: string;
  title: string;
  url?: string;
  owner?: string;
  partOf?: string[];
}

export class BrunoBackend {
  private token?: string;

  constructor(private readonly request: APIRequestContext) {}

  private async authHeaders() {
    if (!this.token) {
      const response = await this.request.get(
        `${BACKEND_URL}/api/auth/guest/refresh`,
        { headers: { 'X-Requested-With': 'XMLHttpRequest' } },
      );
      expect(response.ok()).toBeTruthy();
      this.token = (await response.json()).backstageIdentity.token;
    }
    return { Authorization: `Bearer ${this.token}` };
  }

  async createCollection(collection: NewCollection) {
    const response = await this.request.post(
      `${BACKEND_URL}/api/bruno/collections`,
      {
        headers: await this.authHeaders(),
        data: {
          url: SCIM_COLLECTION_URL,
          owner: 'group:default/guests',
          partOf: [],
          ...collection,
        },
      },
    );
    expect(response.status(), await response.text()).toBe(201);
  }

  async deleteCollection(name: string) {
    const response = await this.request.delete(
      `${BACKEND_URL}/api/bruno/collections/${encodeURIComponent(name)}`,
      { headers: await this.authHeaders() },
    );
    expect([200, 404]).toContain(response.status());
  }

  async entity(name: string) {
    const response = await this.request.get(
      `${BACKEND_URL}/api/catalog/entities/by-name/bruno/default/${encodeURIComponent(
        name,
      )}`,
      { headers: await this.authHeaders() },
    );
    return response.ok() ? response.json() : undefined;
  }

  async waitForEntity(
    name: string,
    predicate: (entity: any) => boolean = () => true,
  ) {
    await expect
      .poll(
        async () => {
          const entity = await this.entity(name);
          return entity ? predicate(entity) : false;
        },
        { timeout: 60_000 },
      )
      .toBe(true);
  }

  async waitForEntityRemoval(name: string) {
    await expect
      .poll(async () => (await this.entity(name)) === undefined, {
        timeout: 60_000,
      })
      .toBe(true);
  }
}

export function uniqueCollectionName(prefix = 'e2e') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export async function signInAsGuest(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Enter' }).click();
  await expect(
    page
      .getByRole('navigation', { name: 'sidebar nav' })
      .getByRole('link', { name: 'Catalog', exact: true }),
  ).toBeVisible();
}

export function entityPath(kind: string, name: string) {
  return `/catalog/default/${kind}/${name}`;
}

export async function captureWindowOpen(page: Page) {
  await page.addInitScript(() => {
    (window as any).__openedUrls = [];
    window.open = (url?: string | URL) => {
      (window as any).__openedUrls.push(String(url));
      return null;
    };
  });
  return () => page.evaluate(() => (window as any).__openedUrls as string[]);
}

export function brunoDeepLink(repoUrl: string) {
  return `https://fetch.usebruno.com/?url=${encodeURIComponent(repoUrl)}`;
}

export const test = base.extend<{ brunoBackend: BrunoBackend }>({
  page: async ({ page }, use) => {
    await signInAsGuest(page);
    await use(page);
  },
  brunoBackend: async ({ request }, use) => {
    await use(new BrunoBackend(request));
  },
});
