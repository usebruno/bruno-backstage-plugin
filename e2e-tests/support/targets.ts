export type Target = 'new' | 'legacy';

export interface TargetConfig {
  baseURL: string;
  catalogIndexPath: string;
  editMenuLabel: string;
  deleteMenuLabel: string;
  toastShowsDescription: boolean;
  gatesMenuByPermission: boolean;
}

export const TARGETS: Record<Target, TargetConfig> = {
  new: {
    baseURL: 'http://localhost:7007',
    catalogIndexPath: '/',
    editMenuLabel: 'Edit Entity',
    deleteMenuLabel: 'Delete entity',
    toastShowsDescription: true,
    gatesMenuByPermission: true,
  },
  legacy: {
    baseURL: 'http://localhost:7008',
    catalogIndexPath: '/catalog',
    editMenuLabel: 'Edit entity',
    deleteMenuLabel: 'Delete entity',
    toastShowsDescription: false,
    gatesMenuByPermission: false,
  },
};

export const TARGET_CONFIG_FILES: Record<Target, string[]> = {
  new: ['app-config.yaml', 'e2e-tests/config/app-config.e2e.yaml'],
  legacy: [
    'app-config.yaml',
    'e2e-tests/config/app-config.e2e.yaml',
    'e2e-tests/config/app-config.e2e.legacy.yaml',
  ],
};

export function selectedTargets(): Target[] {
  return (process.env.E2E_TARGETS ?? 'new,legacy')
    .split(',')
    .map(value => value.trim())
    .filter((value): value is Target => value === 'new' || value === 'legacy');
}
