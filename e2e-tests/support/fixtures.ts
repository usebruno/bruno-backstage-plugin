import { test as base, expect } from '@playwright/test';
import { signIn } from './auth';
import {
  BrunoBackend,
  uniqueCollectionName,
  type NewCollection,
} from './backend';
import { stubBrunoCdn } from './cdn';
import { AddCollectionWizard } from './pages/AddCollectionWizard';
import { TARGETS, type Target, type TargetConfig } from './targets';
import type { User } from './users';

export { expect };

export interface UiCollections {
  create(collection?: Partial<NewCollection>): Promise<string>;
  register(name: string): string;
  uniqueName(): string;
}

export const test = base.extend<{
  target: Target;
  user: User;
  targetConfig: TargetConfig;
  backend: BrunoBackend;
  uiCollection: UiCollections;
  wizard: AddCollectionWizard;
}>({
  target: ['new', { option: true }],
  user: ['guest', { option: true }],
  targetConfig: async ({ target }, use) => {
    await use(TARGETS[target]);
  },
  page: async ({ page, user, targetConfig }, use, testInfo) => {
    if (!testInfo.tags.includes('@external')) {
      await stubBrunoCdn(page);
    }
    await signIn(page, targetConfig.baseURL, user);
    await use(page);
  },
  wizard: async ({ page }, use) => {
    await use(new AddCollectionWizard(page));
  },
  backend: async ({ request, targetConfig }, use) => {
    await use(new BrunoBackend(request, targetConfig.baseURL));
  },
  uiCollection: async ({ backend }, use, testInfo) => {
    const names: string[] = [];
    const admin = backend.as('alice');
    const uniqueName = () => uniqueCollectionName(testInfo.workerIndex);
    await use({
      uniqueName,
      register(name) {
        names.push(name);
        return name;
      },
      async create(collection = {}) {
        const name = collection.name ?? uniqueName();
        names.push(name);
        await admin.createCollection({
          name,
          title: `E2E ${name}`,
          ...collection,
        });
        await admin.waitForEntity(name);
        return name;
      },
    });
    for (const name of names) {
      await admin.deleteCollection(name);
    }
  },
});
