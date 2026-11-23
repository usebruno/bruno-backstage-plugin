import { expect, type Locator, type Page } from '@playwright/test';

export interface CollectionMeta {
  name: string;
  title: string;
  partOf?: { search: string; option: string }[];
  owner?: { search: string; option: string };
}

export class AddCollectionWizard {
  readonly urlField: Locator;
  readonly urlInput: Locator;
  readonly analyzeButton: Locator;
  readonly urlNextButton: Locator;
  readonly verdict: Locator;
  readonly manifestDetails: Locator;
  readonly nameInput: Locator;
  readonly titleInput: Locator;
  readonly nameField: Locator;
  readonly titleField: Locator;
  readonly partOfInput: Locator;
  readonly ownerInput: Locator;
  readonly describeBackButton: Locator;
  readonly describeNextButton: Locator;
  readonly flowPicker: Locator;
  readonly pullRequestFlow: Locator;
  readonly addToCatalogFlow: Locator;
  readonly flowBackButton: Locator;
  readonly flowNextButton: Locator;
  readonly prTitleField: Locator;
  readonly prTitleInput: Locator;
  readonly prBodyInput: Locator;
  readonly prPreview: Locator;
  readonly prBackButton: Locator;
  readonly prDownloadButton: Locator;
  readonly prSubmitButton: Locator;
  readonly runtimeSummary: Locator;
  readonly runtimeError: Locator;
  readonly runtimeSubmitButton: Locator;
  readonly entityCreated: Locator;
  readonly entityAppearsSoon: Locator;
  readonly urlSummary: Locator;
  readonly describeSummary: Locator;
  readonly registerStep: Locator;
  readonly createStep: Locator;
  readonly startOverButton: Locator;
  readonly goToDashboardButton: Locator;

  constructor(readonly page: Page) {
    const id = (testId: string) => page.getByTestId(testId);
    this.urlField = id('bruno-add-url-input');
    this.urlInput = this.urlField.locator('input');
    this.analyzeButton = id('bruno-add-url-analyze');
    this.urlNextButton = id('bruno-add-url-next');
    this.verdict = id('bruno-add-probe-verdict');
    this.manifestDetails = id('bruno-add-manifest-details');
    this.nameField = id('bruno-fields-name');
    this.titleField = id('bruno-fields-title');
    this.nameInput = this.nameField.locator('input');
    this.titleInput = this.titleField.locator('input');
    this.partOfInput = id('bruno-fields-part-of').locator('input');
    this.ownerInput = id('bruno-fields-owner').locator('input');
    this.describeBackButton = id('bruno-add-describe-back');
    this.describeNextButton = id('bruno-add-describe-next');
    this.flowPicker = id('bruno-add-flow-picker');
    this.pullRequestFlow = id('bruno-add-flow-pull-request').getByRole('radio');
    this.addToCatalogFlow = id('bruno-add-flow-add-to-catalog').getByRole(
      'radio',
    );
    this.flowBackButton = id('bruno-add-flow-back');
    this.flowNextButton = id('bruno-add-flow-next');
    this.prTitleField = id('bruno-pr-title');
    this.prTitleInput = this.prTitleField.locator('input');
    this.prBodyInput = id('bruno-pr-body').locator('textarea').first();
    this.prPreview = id('bruno-pr-preview');
    this.prBackButton = id('bruno-pr-back');
    this.prDownloadButton = id('bruno-pr-download');
    this.prSubmitButton = id('bruno-pr-submit');
    this.runtimeSummary = id('bruno-runtime-summary');
    this.runtimeError = id('bruno-runtime-error');
    this.runtimeSubmitButton = id('bruno-runtime-submit');
    this.entityCreated = id('bruno-review-entity-created');
    this.entityAppearsSoon = id('bruno-review-entity-appears-soon');
    this.urlSummary = id('bruno-add-step-url-summary');
    this.describeSummary = id('bruno-add-step-describe-summary');
    this.registerStep = id('bruno-add-step-register');
    this.createStep = id('bruno-add-step-create');
    this.startOverButton = id('bruno-review-start-over');
    this.goToDashboardButton = id('bruno-review-go-to-dashboard');
  }

  async open() {
    await this.page.goto('/bruno/add');
    await expect(this.urlInput).toBeVisible();
  }

  async analyze(url: string) {
    await this.urlInput.fill(url);
    await this.analyzeButton.click();
  }

  async expectFound() {
    await expect(this.verdict).toHaveText(
      /^Found (bruno\.json|opencollection\.yml)/,
    );
  }

  async goToDescribe(url: string) {
    await this.open();
    await this.analyze(url);
    await this.expectFound();
    await this.urlNextButton.click();
    await expect(this.nameInput).toBeVisible();
  }

  async pick(input: Locator, search: string, option: string) {
    await input.fill(search);
    await this.page.getByRole('option', { name: option, exact: true }).click();
  }

  async fillMeta(meta: CollectionMeta) {
    await this.nameInput.fill(meta.name);
    await this.titleInput.fill(meta.title);
    for (const api of meta.partOf ?? []) {
      await this.pick(this.partOfInput, api.search, api.option);
    }
    const owner = meta.owner ?? { search: 'guests', option: 'guests' };
    await this.pick(this.ownerInput, owner.search, owner.option);
  }

  async describe(meta: CollectionMeta) {
    await this.fillMeta(meta);
    await this.describeNextButton.click();
  }

  async goToRegistration(url: string, meta: CollectionMeta) {
    await this.goToDescribe(url);
    await this.describe(meta);
    await expect(this.flowPicker).toBeVisible();
  }

  async goToPullRequest(url: string, meta: CollectionMeta) {
    await this.goToRegistration(url, meta);
    await this.flowNextButton.click();
    await expect(this.prTitleInput).toBeVisible();
  }

  async submitDirectly(url: string, meta: CollectionMeta) {
    await this.goToRegistration(url, meta);
    await this.addToCatalogFlow.check();
    await this.flowNextButton.click();
    await expect(this.runtimeSummary).toBeVisible();
    await this.runtimeSubmitButton.click();
  }
}
