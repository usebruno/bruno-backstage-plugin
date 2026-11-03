import type { Page } from '@playwright/test';

export const BRUNO_CDN = 'https://staging.cdn.usebruno.com/**';

const API_DOCS_STUB = [
  'window.__brunoThemeUpdates = [];',
  'window.Bruno = { apiDocs: function () { return { updateOptions: function (options) {',
  'window.__brunoThemeUpdates.push(options.theme.mode);',
  '} }; } };',
].join('\n');

export async function stubBrunoCdn(page: Page) {
  await page.route(BRUNO_CDN, route => {
    const isScript = new URL(route.request().url()).pathname.endsWith('.js');
    return route.fulfill({
      status: 200,
      contentType: isScript ? 'application/javascript' : 'text/css',
      body: isScript ? API_DOCS_STUB : '',
    });
  });
}
