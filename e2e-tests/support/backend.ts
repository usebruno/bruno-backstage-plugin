import { expect, type APIRequestContext } from '@playwright/test';
import { fetchToken } from './auth';
import { collectionUrl } from './github';
import type { User } from './users';

export interface NewCollection {
  name: string;
  title: string;
  url?: string;
  owner?: string;
  partOf?: string[];
}

export type CatalogEntity = {
  kind: string;
  metadata: {
    name: string;
    title?: string;
    description?: string;
    annotations?: Record<string, string>;
    [key: string]: unknown;
  };
  spec: Record<string, any>;
  relations?: { type: string; targetRef: string }[];
};

export const DEFAULT_COLLECTION_URL = collectionUrl('bru-collection');

export class BrunoBackend {
  private token?: string;

  constructor(
    private readonly request: APIRequestContext,
    readonly baseURL: string,
    readonly user: User = 'guest',
  ) {}

  as(user: User) {
    return new BrunoBackend(this.request, this.baseURL, user);
  }

  async headers() {
    if (!this.token) {
      this.token = await fetchToken(this.request, this.baseURL, this.user);
    }
    return { Authorization: `Bearer ${this.token}` };
  }

  async call(
    method: 'GET' | 'POST' | 'DELETE',
    path: string,
    data?: object,
    authenticated = true,
  ) {
    return this.request.fetch(`${this.baseURL}/api/bruno${path}`, {
      method,
      headers: authenticated ? await this.headers() : {},
      data,
    });
  }

  async createCollection(collection: NewCollection) {
    const response = await this.call('POST', '/collections', {
      url: DEFAULT_COLLECTION_URL,
      owner: 'group:default/guests',
      partOf: [],
      ...collection,
    });
    expect(response.status(), await response.text()).toBe(201);
  }

  async deleteCollection(name: string) {
    const response = await this.call(
      'DELETE',
      `/collections/${encodeURIComponent(name)}`,
    );
    expect([200, 404]).toContain(response.status());
  }

  async catalogEntity(
    kind: string,
    name: string,
  ): Promise<CatalogEntity | undefined> {
    const response = await this.request.get(
      `${
        this.baseURL
      }/api/catalog/entities/by-name/${kind}/default/${encodeURIComponent(
        name,
      )}`,
      { headers: await this.headers() },
    );
    return response.ok() ? response.json() : undefined;
  }

  entity(name: string) {
    return this.catalogEntity('bruno', name);
  }

  async waitForEntity(
    name: string,
    predicate: (entity: CatalogEntity) => boolean = () => true,
    kind = 'bruno',
  ): Promise<CatalogEntity> {
    let found: CatalogEntity | undefined;
    await expect
      .poll(
        async () => {
          found = await this.catalogEntity(kind, name);
          return found ? predicate(found) : false;
        },
        { timeout: 60_000, message: `waiting for ${kind}:default/${name}` },
      )
      .toBe(true);
    return found!;
  }

  async waitForEntityRemoval(name: string) {
    await expect
      .poll(async () => (await this.entity(name)) === undefined, {
        timeout: 60_000,
      })
      .toBe(true);
  }

  async processingErrors(name: string): Promise<string[]> {
    const messages: string[] = [];
    for (const reason of ['pending', 'failed']) {
      const response = await this.request.get(
        `${this.baseURL}/api/catalog/entities/unprocessed/${reason}`,
        { headers: await this.headers() },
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
}

export function hasDefinition(entity: CatalogEntity) {
  return Boolean(entity.spec.definition);
}

export function isProcessed(entity: CatalogEntity) {
  return Boolean(entity.metadata.annotations?.['usebruno.com/origin']);
}

export function uniqueCollectionName(workerIndex: number) {
  return `e2e-${workerIndex}-${Math.random().toString(36).slice(2, 8)}`;
}
