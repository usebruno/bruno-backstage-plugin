import { expect, type Frame, type Locator, type Page } from '@playwright/test';

export const FULL_SCREEN_PARAM = 'fullscreen-collection';

export class CollectionView {
  readonly frameElement: Locator;
  readonly openFullScreenButton: Locator;
  readonly closeFullScreenButton: Locator;
  readonly breadcrumbs: Locator;

  constructor(readonly page: Page) {
    this.frameElement = page.getByTestId('bruno-collection-frame');
    this.openFullScreenButton = page.getByTestId(
      'bruno-collection-full-screen-open',
    );
    this.closeFullScreenButton = page.getByTestId(
      'bruno-collection-full-screen-close',
    );
    this.breadcrumbs = page.getByTestId('bruno-collection-breadcrumbs');
  }

  dialog(title: string) {
    return this.page.getByRole('dialog', { name: title });
  }

  async frameSrc(): Promise<URL> {
    await expect(this.frameElement).toHaveAttribute('src', /\/docs/);
    return new URL(
      await this.frameElement.evaluate(
        element => (element as HTMLIFrameElement).src,
      ),
    );
  }

  async expectDocsFor(name: string, theme: 'light' | 'dark' = 'light') {
    await expect
      .poll(async () => {
        const src = await this.frameSrc();
        return `${src.pathname}?theme=${src.searchParams.get('theme')}`;
      })
      .toBe(`/api/bruno/entities/default/${name}/docs?theme=${theme}`);
  }

  docsFrame(): Frame {
    const frame = this.page.frame({ url: /\/api\/bruno\/entities\// });
    if (!frame) {
      throw new Error('The Bruno collection frame is not loaded');
    }
    return frame;
  }

  async themeUpdates(): Promise<string[]> {
    return this.docsFrame().evaluate(
      () => (window as any).__brunoThemeUpdates ?? [],
    );
  }
}
