import { expect, request } from '@playwright/test';
import {
  BACKEND_URL,
  BrunoBackend,
  SAMPLE_USERS,
  writeRuntimeWritesConfig,
} from './fixtures';

export default async function globalSetup() {
  const context = await request.newContext();
  try {
    await expect
      .poll(
        async () => {
          const response = await context.get(
            `${BACKEND_URL}/api/auth/oauth2Proxy/refresh`,
            {
              headers: {
                'X-Requested-With': 'XMLHttpRequest',
                'x-forwarded-user': SAMPLE_USERS.admin,
              },
            },
          );
          if (response.status() === 404) {
            throw new Error(
              `The backend on ${BACKEND_URL} was not started with ` +
                'e2e-tests/app-config.e2e.yaml, so the oauth2Proxy sign-in ' +
                'is missing. Stop it and rerun, or start it with the configs ' +
                'listed in playwright.config.ts.',
            );
          }
          return response.ok();
        },
        { timeout: 120_000 },
      )
      .toBe(true);

    writeRuntimeWritesConfig(true);
    const brunoBackend = new BrunoBackend(context);
    await brunoBackend.expectRuntimeWrites(true);
    for (const name of ['sarvam-ai-collection', 'qa-github-rest-api']) {
      await brunoBackend.waitForEntity(name, e => Boolean(e.spec.definition));
    }
  } finally {
    await context.dispose();
  }
}
