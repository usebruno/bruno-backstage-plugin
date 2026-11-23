import { expect, type Locator, type Page } from '@playwright/test';
import type { TargetConfig } from '../targets';
import { EntityMenu } from './EntityMenu';

export class EditDialog {
  readonly root: Locator;
  readonly nameInput: Locator;
  readonly titleInput: Locator;
  readonly partOfInput: Locator;
  readonly ownerInput: Locator;
  readonly error: Locator;
  readonly saveButton: Locator;
  readonly cancelButton: Locator;

  constructor(readonly page: Page) {
    this.root = page.getByTestId('bruno-edit-dialog');
    this.nameInput = this.root
      .getByTestId('bruno-fields-name')
      .locator('input');
    this.titleInput = this.root
      .getByTestId('bruno-fields-title')
      .locator('input');
    this.partOfInput = this.root
      .getByTestId('bruno-fields-part-of')
      .locator('input');
    this.ownerInput = this.root
      .getByTestId('bruno-fields-owner')
      .locator('input');
    this.error = this.root.getByTestId('bruno-edit-dialog-error');
    this.saveButton = this.root.getByTestId('bruno-edit-dialog-save');
    this.cancelButton = this.root.getByTestId('bruno-edit-dialog-cancel');
  }

  async pick(input: Locator, search: string, option: string) {
    await input.fill(search);
    await this.page.getByRole('option', { name: option, exact: true }).click();
  }
}

export class DeleteDialog {
  readonly root: Locator;
  readonly error: Locator;
  readonly confirmButton: Locator;
  readonly cancelButton: Locator;

  constructor(readonly page: Page) {
    this.root = page.getByTestId('bruno-delete-dialog');
    this.error = this.root.getByTestId('bruno-delete-dialog-error');
    this.confirmButton = this.root.getByTestId('bruno-delete-dialog-confirm');
    this.cancelButton = this.root.getByTestId('bruno-delete-dialog-cancel');
  }
}

export async function openEditDialog(page: Page, target: TargetConfig) {
  const menu = new EntityMenu(page, target);
  await menu.open();
  await menu.editItem().click();
  const dialog = new EditDialog(page);
  await expect(dialog.root).toBeVisible();
  return dialog;
}

export async function openDeleteDialog(page: Page, target: TargetConfig) {
  const menu = new EntityMenu(page, target);
  await menu.open();
  await menu.deleteItem().click();
  const dialog = new DeleteDialog(page);
  await expect(dialog.root).toBeVisible();
  return dialog;
}

// The new frontend disables the menu item; the legacy app lets the backend refuse.
export async function expectDeleteRefused(
  page: Page,
  target: TargetConfig,
  name: string,
) {
  if (target.gatesMenuByPermission) {
    const menu = new EntityMenu(page, target);
    await menu.open();
    await expect(menu.deleteItem()).toBeDisabled();
    return;
  }
  const dialog = await openDeleteDialog(page, target);
  await dialog.confirmButton.click();
  await expect(dialog.error).toContainText(
    `Could not delete the collection: You are not allowed to delete the collection "${name}".`,
  );
  await expect(dialog.root).toBeVisible();
}

export async function expectEditRefused(
  page: Page,
  target: TargetConfig,
  name: string,
) {
  if (target.gatesMenuByPermission) {
    const menu = new EntityMenu(page, target);
    await menu.open();
    await expect(menu.editItem()).toBeDisabled();
    return;
  }
  const dialog = await openEditDialog(page, target);
  await dialog.titleInput.fill('Edited without permission');
  await dialog.saveButton.click();
  await expect(dialog.error).toContainText(
    `Could not save the collection: You are not allowed to update the collection "${name}".`,
  );
  await expect(dialog.root).toBeVisible();
}
