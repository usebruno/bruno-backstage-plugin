import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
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
  {
    name: 'api-testing-practices-collection',
    title: 'API Testing Practices Collection',
  },
  { name: 'bruno-e2e-demo-collection', title: 'Bruno E2E Demo Collection' },
  { name: 'github-rest-api-collection', title: 'GitHub API Collection' },
  { name: 'orders-collection', title: 'Orders Collection' },
  {
    name: 'scim-provisioning-collection',
    title: 'SCIM Provisioning Collection',
  },
  { name: 'sarvam-ai-collection', title: 'Sarvam AI Collection' },
];

export const SCIM_COLLECTION_URL =
  'https://github.com/bruno-collections/bruno-scim-api-collection/tree/main/scim-collection';

export const QA_REPO = 'https://github.com/vasharma05-bruno/bruno-collections';

export const RUNTIME_WRITES_PROBE =
  '/collections/e2e-runtime-writes-probe/update';

export const RUNTIME_WRITES_CONFIG = join(
  __dirname,
  'app-config.runtime-writes.yaml',
);

export function writeRuntimeWritesConfig(allowed: boolean) {
  writeFileSync(
    RUNTIME_WRITES_CONFIG,
    `bruno:\n  allowRuntimeWrites: ${allowed}\n`,
  );
}

export const REPO_ROOT_WITHOUT_MANIFEST =
  'https://github.com/bruno-collections/openapi-sync-ws';

export const SAMPLE_USERS = {
  guest: 'guest',
  admin: 'alice',
  editor: 'bob',
  viewer: 'carol',
} as const;

export type SampleUser = (typeof SAMPLE_USERS)[keyof typeof SAMPLE_USERS];

function refreshUrl(user: SampleUser) {
  return user === SAMPLE_USERS.guest
    ? `${BACKEND_URL}/api/auth/guest/refresh`
    : `${BACKEND_URL}/api/auth/oauth2Proxy/refresh`;
}

function refreshHeaders(user: SampleUser): Record<string, string> {
  return user === SAMPLE_USERS.guest ? {} : { 'x-forwarded-user': user };
}

export interface NewCollection {
  name: string;
  title: string;
  url?: string;
  owner?: string;
  partOf?: string[];
}

export class BrunoBackend {
  private token?: string;

  constructor(
    private readonly request: APIRequestContext,
    private readonly user: SampleUser = SAMPLE_USERS.guest,
  ) {}

  as(user: SampleUser) {
    return new BrunoBackend(this.request, user);
  }

  private async authHeaders() {
    if (!this.token) {
      const response = await this.request.get(refreshUrl(this.user), {
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
          ...refreshHeaders(this.user),
        },
      });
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

  async call(method: 'GET' | 'POST' | 'DELETE', path: string, data?: object) {
    return this.request.fetch(`${BACKEND_URL}/api/bruno${path}`, {
      method,
      headers: await this.authHeaders(),
      data,
    });
  }

  link(collectionRef: string, apiRefs: string[]) {
    return this.call('POST', '/links', { collectionRef, apiRefs });
  }

  unlink(collectionRef: string, apiRef: string) {
    return this.call(
      'DELETE',
      `/links?collection=${encodeURIComponent(
        collectionRef,
      )}&api=${encodeURIComponent(apiRef)}`,
    );
  }

  async runtimeWritesAllowed() {
    const response = await this.call('POST', RUNTIME_WRITES_PROBE, {
      title: 'probe',
    });
    return response.status() !== 403;
  }

  async expectRuntimeWrites(allowed: boolean) {
    await expect
      .poll(() => this.runtimeWritesAllowed(), { timeout: 30_000 })
      .toBe(allowed);
  }

  async processingErrors(name: string): Promise<string[]> {
    const messages: string[] = [];
    for (const reason of ['pending', 'failed']) {
      const response = await this.request.get(
        `${BACKEND_URL}/api/catalog/entities/unprocessed/${reason}`,
        { headers: await this.authHeaders() },
      );
      expect(response.ok()).toBeTruthy();
      const { entities } = await response.json();
      for (const entity of entities) {
        if (entity.unprocessed_entity?.metadata?.name === name) {
          for (const error of entity.errors ?? []) {
            messages.push(String(error.message));
          }
        }
      }
    }
    return messages;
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

  async entities(): Promise<any[]> {
    const response = await this.request.get(
      `${BACKEND_URL}/api/catalog/entities?filter=kind=bruno`,
      { headers: await this.authHeaders() },
    );
    expect(response.ok()).toBeTruthy();
    return response.json();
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

export async function signIn(page: Page, user: SampleUser) {
  if (user !== SAMPLE_USERS.guest) {
    await page.route('**/api/auth/guest/refresh*', async route => {
      const response = await route.fetch({
        url: refreshUrl(user),
        headers: { ...route.request().headers(), ...refreshHeaders(user) },
      });
      await route.fulfill({ response });
    });
  }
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

export const test = base.extend<{
  user: SampleUser;
  brunoBackend: BrunoBackend;
}>({
  user: [SAMPLE_USERS.guest, { option: true }],
  page: async ({ page, user }, use) => {
    await signIn(page, user);
    await use(page);
  },
  brunoBackend: async ({ request }, use) => {
    await use(new BrunoBackend(request));
  },
});
