import { ConfigReader } from '@backstage/config';
import { Entity } from '@backstage/catalog-model';
import type { Response } from 'express';
import {
  applyDocsEmbeddingHeaders,
  escapeHtml,
  generateBrunoApiDocs,
  missingDefinitionMessage,
  sendDocsErrorPage,
} from './brunoApiDocs';

function mockResponse() {
  const res = {
    removeHeader: jest.fn(),
    setHeader: jest.fn(),
    status: jest.fn(),
    type: jest.fn(),
    send: jest.fn(),
  };
  res.status.mockReturnValue(res);
  res.type.mockReturnValue(res);
  return res;
}

function entity(annotations?: Record<string, string>): Entity {
  return {
    apiVersion: 'usebruno.com/v1alpha1',
    kind: 'Bruno',
    metadata: { name: 'pets', annotations },
  };
}

describe('escapeHtml', () => {
  it('escapes markup characters', () => {
    expect(escapeHtml('<a href="x">&</a>')).toBe(
      '&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;',
    );
  });
});

describe('applyDocsEmbeddingHeaders', () => {
  it('allows framing by the app and drops X-Frame-Options', () => {
    const res = mockResponse();
    applyDocsEmbeddingHeaders(
      res as unknown as Response,
      new ConfigReader({ app: { baseUrl: 'http://localhost:3000' } }),
    );
    expect(res.removeHeader).toHaveBeenCalledWith('X-Frame-Options');
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Security-Policy',
      expect.stringContaining("frame-ancestors 'self' http://localhost:3000"),
    );
  });

  it('allows only self without an app base url', () => {
    const res = mockResponse();
    applyDocsEmbeddingHeaders(res as unknown as Response, new ConfigReader({}));
    expect(res.setHeader.mock.calls[0][1]).toMatch(/frame-ancestors 'self'$/);
  });
});

describe('sendDocsErrorPage', () => {
  it('sends an escaped html error page', () => {
    const res = mockResponse();
    sendDocsErrorPage(res as unknown as Response, 404, 'no <b>x</b>');
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.type).toHaveBeenCalledWith('text/html');
    expect(res.send).toHaveBeenCalledWith(
      '<!DOCTYPE html><html><body><h1>404</h1><p>no &lt;b&gt;x&lt;/b&gt;</p></body></html>',
    );
  });
});

describe('missingDefinitionMessage', () => {
  it('explains an error omission', () => {
    expect(
      missingDefinitionMessage(
        entity({ 'usebruno.com/definition-omitted': 'error' }),
      ),
    ).toContain('could not be generated');
  });

  it('names any other omission reason', () => {
    expect(
      missingDefinitionMessage(
        entity({ 'usebruno.com/definition-omitted': 'other' }),
      ),
    ).toBe('No OpenCollection document is stored on this entity (other).');
  });

  it('explains a definition that is not generated yet', () => {
    expect(missingDefinitionMessage(entity())).toContain(
      'has been generated for this collection yet',
    );
  });
});

describe('generateBrunoApiDocs', () => {
  it('embeds the yaml safely with an escaped title and theme', () => {
    const html = generateBrunoApiDocs(
      'https://github.com/acme/pets',
      'info: </script><script>x',
      'Pets & <Co>',
      'dark',
      'http://localhost:3000',
    );
    expect(html).toContain(
      '<title>Pets &amp; &lt;Co&gt; - API Documentation</title>',
    );
    expect(html).toContain(
      'const collectionData = "info: <\\/script><script>x";',
    );
    expect(html).toContain('window.Bruno.apiDocs(');
    expect(html).toContain('repositoryUrl: "https://github.com/acme/pets",');
    expect(html).toContain("theme: { variant: 'backstage', mode: 'dark' },");
    expect(html).toContain('hideThemeSwitcher: true');
    expect(html).toContain('const appOrigin = "http://localhost:3000";');
    expect(html).toContain('docs.updateOptions(');
    expect(html).not.toContain('</script><script>x');
  });

  it('escapes the url and omits it when missing', () => {
    expect(
      generateBrunoApiDocs("https://x/'</script>", 'x', 't', 'light'),
    ).toContain(`repositoryUrl: "https://x/'<\\/script>",`);
    const html = generateBrunoApiDocs(undefined, 'x', 't', 'light');
    expect(html).not.toContain('repositoryUrl');
    expect(html).toContain('const appOrigin = null;');
  });
});
