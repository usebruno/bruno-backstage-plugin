import type { Locator, Page } from '@playwright/test';
import { entityPath } from './BrunoEntityPage';

export class ApiEntityPage {
  readonly collectionTabs: Locator;

  constructor(readonly page: Page, readonly name: string) {
    this.collectionTabs = page.getByRole('tablist', {
      name: 'Bruno collections',
    });
  }

  async open(tab: '' | '/collection' = '') {
    await this.page.goto(`${entityPath('api', this.name)}${tab}`);
  }

  openInBrunoButton(collection: string) {
    return this.page.getByTestId(`bruno-card-open-in-bruno-${collection}`);
  }

  viewCollectionButton(collection: string) {
    return this.page.getByTestId(`bruno-card-view-collection-${collection}`);
  }

  collectionLink(collection: string) {
    return this.page.locator(`a[href$="${entityPath('bruno', collection)}"]`);
  }

  collectionTab(name: string) {
    return this.page.getByTestId(`bruno-api-collections-tab-${name}`);
  }
}
