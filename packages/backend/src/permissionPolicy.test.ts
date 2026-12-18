import {
  AuthorizeResult,
  createPermission,
} from '@backstage/plugin-permission-common';
import { PolicyQueryUser } from '@backstage/plugin-permission-node';
import {
  brunoCollectionCreatePermission,
  brunoCollectionDeletePermission,
  brunoCollectionUpdatePermission,
} from '@usebruno/backstage-plugin-backend';
import { DemoPermissionPolicy } from './permissionPolicy';

const policy = new DemoPermissionPolicy();

const user = (...ownershipEntityRefs: string[]) =>
  ({
    info: { userEntityRef: 'user:default/someone', ownershipEntityRefs },
  } as unknown as PolicyQueryUser);

const decide = async (
  permission: Parameters<DemoPermissionPolicy['handle']>[0]['permission'],
  who?: PolicyQueryUser,
) => (await policy.handle({ permission }, who)).result;

const { ALLOW, DENY } = AuthorizeResult;

describe('DemoPermissionPolicy', () => {
  it('allows permissions that are not Bruno permissions', async () => {
    const other = createPermission({
      name: 'catalog.entity.read',
      attributes: { action: 'read' },
    });
    expect(await decide(other)).toBe(ALLOW);
    expect(await decide(other, user('group:default/bruno-viewers'))).toBe(
      ALLOW,
    );
  });

  it.each([
    ['user:default/guest', [ALLOW, ALLOW, ALLOW]],
    ['group:default/bruno-admins', [ALLOW, ALLOW, ALLOW]],
    ['group:default/bruno-editors', [DENY, DENY, ALLOW]],
    ['group:default/bruno-viewers', [DENY, DENY, DENY]],
    ['group:default/guests', [ALLOW, ALLOW, ALLOW]],
    ['user:default/devsi', [ALLOW, ALLOW, ALLOW]],
    ['user:default/lokesh', [DENY, DENY, ALLOW]],
    ['user:default/abhishek.devgan', [DENY, DENY, ALLOW]],
    ['user:default/aparna', [DENY, DENY, DENY]],
    ['group:default/other', [ALLOW, ALLOW, ALLOW]],
  ])('decides create, delete and update for %s', async (ref, expected) => {
    const who = user('user:default/someone', ref);
    expect([
      await decide(brunoCollectionCreatePermission, who),
      await decide(brunoCollectionDeletePermission, who),
      await decide(brunoCollectionUpdatePermission, who),
    ]).toEqual(expected);
  });

  it('denies Bruno permissions without a user', async () => {
    expect(await decide(brunoCollectionCreatePermission)).toBe(DENY);
    expect(await decide(brunoCollectionUpdatePermission)).toBe(DENY);
  });
});
