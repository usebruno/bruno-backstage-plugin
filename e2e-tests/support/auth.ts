import { expect, type APIRequestContext, type Page } from '@playwright/test';
import type { User } from './users';

export function refreshHeaders(user: User): Record<string, string> {
  return {
    'X-Requested-With': 'XMLHttpRequest',
    'x-forwarded-user': user,
  };
}

export async function fetchToken(
  request: APIRequestContext,
  baseURL: string,
  user: User,
): Promise<string> {
  const response = await request.get(
    `${baseURL}/api/auth/oauth2Proxy/refresh`,
    { headers: refreshHeaders(user) },
  );
  expect(response.ok(), await response.text()).toBeTruthy();
  return (await response.json()).backstageIdentity.token;
}

export async function signIn(page: Page, baseURL: string, user: User) {
  await page.route('**/api/auth/guest/refresh*', async route => {
    const response = await route.fetch({
      url: `${baseURL}/api/auth/oauth2Proxy/refresh`,
      headers: { ...route.request().headers(), ...refreshHeaders(user) },
    });
    await route.fulfill({ response });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Enter' }).click();
  await expect(
    page
      .getByRole('navigation', { name: 'sidebar nav' })
      .getByRole('link', { name: 'Bruno', exact: true }),
  ).toBeVisible();
}
