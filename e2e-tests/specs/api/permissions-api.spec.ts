import { test, expect } from '../../support/fixtures';
import { DEFAULT_COLLECTION_URL } from '../../support/backend';
import { ACCESS, USERS } from '../../support/users';
import type { APIResponse } from '@playwright/test';

async function expectAccess(
  response: APIResponse,
  allowed: boolean,
  okStatus: number,
  deniedAction: string,
) {
  if (allowed) {
    expect(response.status(), await response.text()).toBe(okStatus);
  } else {
    expect(response.status()).toBe(403);
    expect((await response.json()).error.message).toBe(
      `You are not allowed to ${deniedAction}.`,
    );
  }
}

test.describe('Bruno API permissions', () => {
  for (const user of USERS) {
    test(`${user} gets the expected access`, async ({
      backend,
      uiCollection,
    }) => {
      const access = ACCESS[user];
      const asUser = backend.as(user);
      const seeded = await uiCollection.create();
      const created = uiCollection.register(uiCollection.uniqueName());

      await expectAccess(
        await asUser.call('POST', '/collections', {
          name: created,
          title: `E2E ${created}`,
          url: DEFAULT_COLLECTION_URL,
          owner: 'group:default/guests',
          partOf: [],
        }),
        access.create,
        201,
        'add Bruno collections',
      );
      await expectAccess(
        await asUser.call('POST', `/collections/${seeded}/update`, {
          title: `E2E ${seeded} by ${user}`,
        }),
        access.update,
        200,
        `update the collection "${seeded}"`,
      );
      await expectAccess(
        await asUser.call('DELETE', `/collections/${seeded}`),
        access.delete,
        200,
        `delete the collection "${seeded}"`,
      );
    });
  }
});
