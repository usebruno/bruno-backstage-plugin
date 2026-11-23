import { expect, type Locator, type Page } from '@playwright/test';

export function entityPath(kind: string, name: string) {
  return `/catalog/default/${kind}/${name}`;
}

export class BrunoEntityPage {
  readonly openInBrunoButton: Locator;
  readonly docsEmpty: Locator;

  constructor(readonly page: Page, readonly name: string) {
    this.openInBrunoButton = page.getByTestId('bruno-info-card-open-in-bruno');
    this.docsEmpty = page.getByTestId('bruno-info-card-docs-empty');
  }

  async open(tab: '' | '/collection' = '') {
    await this.page.goto(`${entityPath('bruno', this.name)}${tab}`);
  }

  tab(name: string) {
    return this.page
      .getByRole('tab', { name, exact: true })
      .or(
        this.page
          .getByRole('navigation', { name: 'Content navigation' })
          .getByRole('link', { name, exact: true }),
      );
  }

  heading(title: string) {
    return this.page.getByRole('heading', { name: title }).first();
  }

  async expectTitle(title: string) {
    await expect(this.heading(title)).toBeVisible();
  }
}
