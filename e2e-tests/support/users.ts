export const USERS = ['guest', 'alice', 'bob', 'carol'] as const;

export type User = (typeof USERS)[number];

export interface BrunoAccess {
  create: boolean;
  update: boolean;
  delete: boolean;
}

export const ACCESS: Record<User, BrunoAccess> = {
  guest: { create: true, update: true, delete: true },
  alice: { create: true, update: true, delete: true },
  bob: { create: false, update: true, delete: false },
  carol: { create: false, update: false, delete: false },
};
