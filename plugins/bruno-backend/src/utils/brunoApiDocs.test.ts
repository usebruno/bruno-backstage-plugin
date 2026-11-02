import { ConfigReader } from '@backstage/config';
import { Entity } from '@backstage/catalog-model';
import type { Response } from 'express';
import {
  applyDocsEmbeddingHeaders,
  escapeHtml,
  generateBrunoApiDocs,
  missingDefinitionMessage,
  readAllowedAppOrigins,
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

describe('readAllowedAppOrigins', () => {
  it('returns the app origin', () => {
    expect(
      readAllowedAppOrigins(
        new ConfigReader({ app: { baseUrl: 'http://localhost:3000' } }),
      ),
    ).toEqual(['http://localhost:3000']);
  });

  it('adds the extra origins without duplicates', () => {
    expect(
      readAllowedAppOrigins(
        new ConfigReader({
          app: { baseUrl: 'http://localhost:3000' },
          bruno: {
            extraAllowedOrigins: [
              'http://localhost:3010',
              'http://localhost:3000',
            ],
          },
        }),
      ),
    ).toEqual(['http://localhost:3000', 'http://localhost:3010']);
  });

  it('normalises urls to their origin', () => {
    expect(
      readAllowedAppOrigins(
        new ConfigReader({
          app: { baseUrl: 'https://backstage.example.com/app/' },
          bruno: { extraAllowedOrigins: ['https://legacy.example.com/'] },
        }),
      ),
    ).toEqual(['https://backstage.example.com', 'https://legacy.example.com']);
  });

  it('uses only the extra origins without an app base url', () => {
    expect(
      readAllowedAppOrigins(
        new ConfigReader({
          bruno: { extraAllowedOrigins: ['http://localhost:3010'] },
        }),
      ),
    ).toEqual(['http://localhost:3010']);
    expect(readAllowedAppOrigins(new ConfigReader({}))).toEqual([]);
  });

  it('throws on an invalid origin', () => {
    expect(() =>
      readAllowedAppOrigins(
        new ConfigReader({ bruno: { extraAllowedOrigins: ['not a url'] } }),
      ),
    ).toThrow();
  });
});

describe('applyDocsEmbeddingHeaders', () => {
  it('allows framing by the app and drops X-Frame-Options', () => {
    const res = mockResponse();
    applyDocsEmbeddingHeaders(res as unknown as Response, [
      'http://localhost:3000',
    ]);
    expect(res.removeHeader).toHaveBeenCalledWith('X-Frame-Options');
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Security-Policy',
      expect.stringContaining("frame-ancestors 'self' http://localhost:3000"),
    );
  });

  it('allows framing by every app origin', () => {
    const res = mockResponse();
    applyDocsEmbeddingHeaders(res as unknown as Response, [
      'http://localhost:3000',
      'http://localhost:3010',
    ]);
    expect(res.setHeader.mock.calls[0][1]).toMatch(
      /frame-ancestors 'self' http:\/\/localhost:3000 http:\/\/localhost:3010$/,
    );
  });

  it('allows only self without app origins', () => {
    const res = mockResponse();
    applyDocsEmbeddingHeaders(res as unknown as Response, []);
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
      ['http://localhost:3000'],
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
    expect(html).toContain('const appOrigins = ["http://localhost:3000"];');
    expect(html).toContain('docs.updateOptions(');
    expect(html).not.toContain('</script><script>x');
  });

  it('escapes the url and omits it when missing', () => {
    expect(
      generateBrunoApiDocs("https://x/'</script>", 'x', 't', 'light'),
    ).toContain(`repositoryUrl: "https://x/'<\\/script>",`);
    const html = generateBrunoApiDocs(undefined, 'x', 't', 'light');
    expect(html).not.toContain('repositoryUrl');
    expect(html).toContain('const appOrigins = [];');
  });

  it('checks theme messages against every app origin', () => {
    const html = generateBrunoApiDocs(undefined, 'x', 't', 'light', [
      'http://localhost:3000',
      'http://localhost:3010',
    ]);
    expect(html).toContain(
      'const appOrigins = ["http://localhost:3000","http://localhost:3010"];',
    );
    expect(html).toContain(
      'if (appOrigins.length && !appOrigins.includes(event.origin)) return;',
    );
  });

  it('escapes the app origins', () => {
    expect(
      generateBrunoApiDocs(undefined, 'x', 't', 'light', ['http://x</script>']),
    ).toContain('const appOrigins = ["http://x<\\/script>"];');
  });
});
