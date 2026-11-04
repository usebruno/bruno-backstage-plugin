import { expect, type Locator, type Page } from '@playwright/test';

export class DashboardPage {
  readonly heading: Locator;
  readonly addButton: Locator;

  constructor(readonly page: Page) {
    this.heading = page.getByRole('heading', {
      name: 'My Company Collection Explorer',
    });
    this.addButton = page
      .getByRole('button', { name: 'Add Bruno Collection' })
      .or(page.getByRole('link', { name: 'Add Bruno Collection' }));
  }

  async openFromSidebar() {
    await this.page
      .getByRole('navigation', { name: 'sidebar nav' })
      .getByRole('link', { name: 'Bruno', exact: true })
      .click();
    await expect(this.page).toHaveURL(/\/bruno(\?|$)/);
    await expect(this.heading).toBeVisible();
  }

  userFilter(label: 'Owned' | 'Starred' | 'All') {
    return this.page.getByRole('menuitem', {
      name: new RegExp(`^${label}\\b`),
    });
  }

  starButton(title: string) {
    return this.row(title).getByRole('button', { name: 'Add to favorites' });
  }

  tableTitle(pattern: RegExp) {
    return this.page.getByText(pattern);
  }

  row(title: string) {
    return this.page.getByRole('row').filter({
      has: this.page.getByRole('link', { name: title, exact: true }),
    });
  }

  collectionLink(title: string) {
    return this.page.getByRole('link', { name: title, exact: true });
  }

  entityLink(name: string) {
    return this.page.locator(`a[href$="/catalog/default/bruno/${name}"]`);
  }
}
