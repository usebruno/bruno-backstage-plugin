import type { Response } from 'express';
import type { Config } from '@backstage/config';
import {
  DEFINITION_BYTES_ANNOTATION,
  DEFINITION_OMITTED_ANNOTATION,
} from '../processor/utils';
import type { Entity } from '@backstage/catalog-model';

const CDN = 'https://staging.cdn.usebruno.com/api-docs';

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function applyDocsEmbeddingHeaders(res: Response, config: Config): void {
  const appBaseUrl = config.getOptionalString('app.baseUrl');
  const frameAncestors = ["'self'", appBaseUrl].filter(Boolean).join(' ');
  res.removeHeader('X-Frame-Options');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https: blob:",
      "style-src 'self' 'unsafe-inline' https: data:",
      "font-src 'self' data: https:",
      "img-src 'self' data: blob: https:",
      "media-src 'self' data: blob: https:",
      "connect-src 'self' https: data: blob:",
      "worker-src 'self' blob: https:",
      "frame-src 'self' https:",
      `frame-ancestors ${frameAncestors}`,
    ].join('; '),
  );
}

export function sendDocsErrorPage(
  res: Response,
  status: number,
  message: string,
): void {
  res
    .status(status)
    .type('text/html')
    .send(
      `<!DOCTYPE html><html><body><h1>${status}</h1><p>${escapeHtml(
        message,
      )}</p></body></html>`,
    );
}

export function missingDefinitionMessage(entity: Entity): string {
  const annotations = entity.metadata.annotations ?? {};
  const omitted = annotations[DEFINITION_OMITTED_ANNOTATION];
  const bytes = annotations[DEFINITION_BYTES_ANNOTATION];
  if (omitted === 'size') {
    return (
      "This collection's OpenCollection document" +
      (bytes ? ` (${bytes} bytes)` : '') +
      ' exceeds the configured bruno.definition.maxBytes, so it was not ' +
      'stored on the entity and cannot be rendered. Raise that limit in your ' +
      'Backstage configuration.'
    );
  }
  if (omitted === 'error') {
    return (
      'The OpenCollection document for this collection could not be generated. ' +
      "Check the entity's processing errors for why the collection could not " +
      'be read.'
    );
  }
  if (omitted) {
    return `No OpenCollection document is stored on this entity (${omitted}).`;
  }
  return (
    'No API documentation has been generated for this collection yet. It is ' +
    'written to the entity the first time Backstage reads the collection from ' +
    'source control — check back in a minute.'
  );
}

export function generateOcDocsHtml(
  yaml: string,
  title: string,
  theme: 'light' | 'dark',
): string {
  const data = JSON.stringify(yaml).replace(/<(\/script)/gi, '<\\$1');
  return [
    '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/>',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0"/>',
    `<title>${escapeHtml(title)} - API Documentation</title>`,
    '<style>html,body{margin:0;padding:0;height:100%}#opencollection-container{width:100vw;height:100vh}</style>',
    `<link rel="stylesheet" href="${CDN}/api-docs.css"/>`,
    `<script src="${CDN}/api-docs.js"></script>`,
    '</head><body><div id="opencollection-container"></div>',
    '<script>',
    `const collectionData = ${data};`,
    'new window.OpenCollection({',
    "target: document.getElementById('opencollection-container'),",
    'opencollection: collectionData,',
    `theme: '${theme}' });`,
    '</script></body></html>',
  ].join('');
}
