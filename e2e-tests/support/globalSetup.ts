import { expect, request } from '@playwright/test';
import { refreshHeaders } from './auth';
import { BrunoBackend, hasDefinition, type CatalogEntity } from './backend';
import { FIXTURE_REF } from './github';
import {
  TARGETS,
  TARGET_CONFIG_FILES,
  selectedTargets,
  type Target,
} from './targets';

const FIXTURES: {
  kind: string;
  name: string;
  ready: (entity: CatalogEntity) => boolean;
}[] = [
  { kind: 'bruno', name: 'qa-github-rest-api', ready: hasDefinition },
  { kind: 'bruno', name: 'e2e-bru-collection', ready: hasDefinition },
  {
    kind: 'bruno',
    name: 'qa-broken-manifest',
    ready: entity =>
      entity.metadata.annotations?.['usebruno.com/definition-omitted'] ===
      'error',
  },
  { kind: 'api', name: 'e2e-url-location-api', ready: () => true },
];

async function waitForTarget(target: Target) {
  const { baseURL } = TARGETS[target];
  const context = await request.newContext();
  try {
    await expect
      .poll(
        async () =>
          (
            await context.get(`${baseURL}/api/bruno/health`).catch(() => null)
          )?.status(),
        { timeout: 120_000, message: `${baseURL}/api/bruno/health` },
      )
      .toBe(200);

    const refreshStatus = () =>
      context
        .get(`${baseURL}/api/auth/oauth2Proxy/refresh`, {
          headers: refreshHeaders('alice'),
        })
        .then(response => response.status())
        .catch(() => 0);

    if ((await refreshStatus()) === 404) {
      throw new Error(
        `The backend on ${baseURL} has no oauth2Proxy sign-in, so it was not ` +
          `started with ${TARGET_CONFIG_FILES[target].join(
            ', ',
          )}. Stop it and rerun.`,
      );
    }

    await expect
      .poll(refreshStatus, {
        timeout: 120_000,
        message: `user:default/alice was not ingested on ${baseURL}.`,
      })
      .toBe(200);

    const backend = new BrunoBackend(context, baseURL, 'alice');
    for (const { kind, name, ready } of FIXTURES) {
      await expect
        .poll(
          async () => {
            const entity = await backend
              .catalogEntity(kind, name)
              .catch(() => undefined);
            return entity ? ready(entity) : false;
          },
          {
            timeout: 120_000,
            message:
              `${kind}:default/${name} was not ingested on ${baseURL}. ` +
              'GITHUB_TOKEN must be able to read usebruno/bruno-backstage-plugin ' +
              `and E2E_FIXTURE_REF (${FIXTURE_REF}) must exist on GitHub.`,
          },
        )
        .toBe(true);
    }
  } finally {
    await context.dispose();
  }
}

export default async function globalSetup() {
  for (const target of selectedTargets()) {
    await waitForTarget(target);
  }
}
