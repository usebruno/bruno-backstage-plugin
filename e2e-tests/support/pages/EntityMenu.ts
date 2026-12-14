import type { Locator, Page } from '@playwright/test';
import type { TargetConfig } from '../targets';

export class EntityMenu {
  constructor(readonly page: Page, readonly target: TargetConfig) {}

  async open() {
    await this.page
      .getByRole('button', { name: /^(More actions|more)$/ })
      .click();
  }

  item(name: string) {
    return this.page.getByRole('menuitem', { name });
  }

  editItem() {
    return this.item(this.target.editMenuLabel);
  }

  deleteItem() {
    return this.item(this.target.deleteMenuLabel);
  }

  enabled(item: Locator) {
    return item.and(this.page.locator(':not([aria-disabled="true"])'));
  }

  unregisterItem() {
    return this.item('Unregister entity');
  }
}
