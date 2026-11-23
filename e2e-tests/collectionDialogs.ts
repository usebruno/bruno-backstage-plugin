import type { Page } from '@playwright/test';

export async function openEditDialog(page: Page) {
  await page.getByText('Edit Entity').click();
  return page.getByRole('dialog');
}

export async function saveTitle(page: Page, title: string) {
  const dialog = await openEditDialog(page);
  await dialog.getByLabel('Display title').fill(title);
  await dialog.getByRole('button', { name: 'Save' }).click();
  return dialog;
}

export async function openDeleteDialog(page: Page) {
  await page.getByText('Delete Entity').click();
  return page.getByRole('dialog');
}

export async function confirmDelete(page: Page) {
  const dialog = await openDeleteDialog(page);
  await dialog.getByRole('button', { name: 'Delete' }).click();
  return dialog;
}
