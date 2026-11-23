import {
  defineConfig,
  devices,
  type PlaywrightTestOptions,
  type PlaywrightWorkerOptions,
  type Project,
} from '@playwright/test';
import {
  TARGETS,
  TARGET_CONFIG_FILES,
  selectedTargets,
  type Target,
} from './e2e-tests/support/targets';

type Options = { target: Target };

type TargetProject = Project<
  PlaywrightTestOptions & Options,
  PlaywrightWorkerOptions
>;

const CI = !!process.env.CI;

const BUILD: Record<Target, string> = {
  new: 'yarn workspace @usebruno/backstage-app build',
  legacy: 'yarn workspace @usebruno/backstage-app-legacy build',
};

function startCommand(target: Target) {
  const configs = TARGET_CONFIG_FILES[target]
    .map(config => `--config ../../${config}`)
    .join(' ');
  return `yarn workspace @usebruno/backstage-backend start ${configs}`;
}

const targets = selectedTargets();

const external = CI ? [/@external/] : [];

function uiProject(target: Target, skipTag: RegExp): TargetProject {
  return {
    name: target,
    testDir: 'e2e-tests/specs/ui',
    grepInvert: [skipTag, ...external],
    use: {
      ...devices['Desktop Chrome'],
      baseURL: TARGETS[target].baseURL,
      target,
    },
  };
}

const projects: TargetProject[] = [];
if (targets.includes('new')) {
  projects.push(uiProject('new', /@legacy-only/), {
    name: 'api',
    testDir: 'e2e-tests/specs/api',
    grepInvert: external,
    use: { baseURL: TARGETS.new.baseURL, target: 'new' },
  });
}
if (targets.includes('legacy')) {
  projects.push(uiProject('legacy', /@new-only/));
}

export default defineConfig<Options>({
  testDir: 'e2e-tests/specs',
  testMatch: '**/*.spec.ts',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  globalSetup: require.resolve('./e2e-tests/support/globalSetup'),
  reporter: CI
    ? [
        ['list'],
        ['html', { open: 'never', outputFolder: 'e2e-test-report' }],
        ['github'],
      ]
    : [['html', { open: 'never', outputFolder: 'e2e-test-report' }]],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: CI ? 'retain-on-failure' : 'off',
  },
  outputDir: 'node_modules/.cache/e2e-test-results',
  webServer: targets.map(target => ({
    command: CI
      ? startCommand(target)
      : `${BUILD[target]} && ${startCommand(target)}`,
    url: `${TARGETS[target].baseURL}/api/bruno/health`,
    reuseExistingServer: !CI,
    timeout: 180_000,
    stdout: CI ? ('pipe' as const) : ('ignore' as const),
  })),
  projects,
});
