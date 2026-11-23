import type { Page } from '@playwright/test';
import { expect } from './fixtures';

export interface CollectionMeta {
  name: string;
  title: string;
  partOf?: { search: string; option: string }[];
  owner?: { search: string; option: string };
}

export function collectionUrlInput(page: Page) {
  return page.getByPlaceholder(
    'https://github.com/owner/repo/tree/main/collection',
  );
}

export async function openWizard(page: Page) {
  await page.goto('/bruno/add');
  await expect(collectionUrlInput(page)).toBeVisible();
}

export async function analyzeUrl(page: Page, url: string) {
  await collectionUrlInput(page).fill(url);
  await page.getByRole('button', { name: 'Analyze' }).click();
}

export function nextButton(page: Page) {
  return page.getByRole('button', { name: 'Next', exact: true }).last();
}

export async function next(page: Page) {
  await nextButton(page).click();
  await expect
    .poll(() => page.getByRole('button', { name: 'Next', exact: true }).count())
    .toBeLessThan(2);
}

export async function pickOption(
  page: Page,
  label: string,
  search: string,
  option: string,
) {
  await page.getByLabel(label).fill(search);
  await page.getByRole('option', { name: option, exact: true }).click();
}

export async function fillMeta(page: Page, meta: CollectionMeta) {
  await page.getByLabel('Entity name').fill(meta.name);
  await page.getByLabel('Display title').fill(meta.title);
  for (const api of meta.partOf ?? []) {
    await pickOption(page, 'Part of (APIs)', api.search, api.option);
  }
  const owner = meta.owner ?? { search: 'guests', option: 'guests' };
  await pickOption(page, 'Owner', owner.search, owner.option);
}

export async function reachIngestionStep(
  page: Page,
  url: string,
  meta: CollectionMeta,
) {
  await openWizard(page);
  await analyzeUrl(page, url);
  await expect(page.getByText(/^Found bruno\.json/)).toBeVisible();
  await next(page);
  await fillMeta(page, meta);
  await next(page);
  await expect(
    page.getByRole('radiogroup', { name: 'How to register the collection' }),
  ).toBeVisible();
}
