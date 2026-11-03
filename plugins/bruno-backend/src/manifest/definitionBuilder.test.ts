import { mockServices } from '@backstage/backend-test-utils';
import yaml from 'js-yaml';
import { buildDefinition, extractDocs } from './definitionBuilder';
import type { CollectionManifest } from './types';

const URL = 'https://github.com/acme/payments/tree/main/collection';

const bruManifest: CollectionManifest = {
  format: 'bru',
  manifestPath: 'bruno.json',
  rootPrefix: '',
  title: 'Payments',
};

const ymlManifest: CollectionManifest = {
  format: 'opencollection',
  manifestPath: 'opencollection.yml',
  rootPrefix: '',
  title: 'Payments',
};

const request = (
  name: string,
  seq: number,
  extra = '',
  auth = 'inherit',
) => `meta {
  name: ${name}
  type: http
  seq: ${seq}
}

get {
  url: https://api.example.com/${name}
  body: none
  auth: ${auth}
}
${extra}`;

function bruTree(): Map<string, string> {
  return new Map([
    [
      'bruno.json',
      JSON.stringify({
        version: '1',
        name: 'Payments',
        type: 'collection',
      }),
    ],
    [
      'collection.bru',
      `headers {
  x-tenant: acme
}

auth {
  mode: bearer
}

auth:bearer {
  token: {{token}}
}
`,
    ],
    ['zeta.bru', request('zeta', 1)],
    ['alpha.bru', request('alpha', 2)],
    [
      'orders/folder.bru',
      `meta {
  name: orders
  seq: 1
}

headers {
  x-folder: orders
}
`,
    ],
    [
      'orders/list.bru',
      request(
        'list',
        1,
        `
auth:oauth2 {
  grant_type: client_credentials
  access_token_url: https://auth.example.com/token
  client_id: id
}
`,
        'oauth2',
      ),
    ],
    [
      'environments/prod.bru',
      `vars {
  host: https://api.example.com
}
vars:secret [
  token
]
`,
    ],
    ['environments/dev.bru', 'vars {\n  host: http://localhost\n}\n'],
    ['broken.bru', 'meta {'],
  ]);
}

describe('buildDefinition', () => {
  const logger = mockServices.logger.mock();

  beforeEach(() => jest.clearAllMocks());

  it('builds the OpenCollection definition from a bru collection', () => {
    const result = buildDefinition(bruTree(), bruManifest, URL, logger);

    expect(result.definitionOmitted).toBeUndefined();
    expect(result.requestCount).toBe(3);
    expect(result.docs).toBeUndefined();

    const doc = yaml.load(result.definition!) as any;
    expect(doc.info.name).toBe('Payments');
    expect(doc.extensions.bruno).toEqual({
      exportedUsing: 'bruno-for-backstage',
    });
    expect(doc.request.headers).toEqual([
      expect.objectContaining({ name: 'x-tenant', value: 'acme' }),
    ]);
    expect(doc.request.auth).toMatchObject({
      type: 'bearer',
      token: '{{token}}',
    });
    expect(doc.items.map((i: any) => i.info.name)).toEqual([
      'orders',
      'zeta',
      'alpha',
    ]);
    expect(doc.items[0].request.headers).toEqual([
      expect.objectContaining({ name: 'x-folder', value: 'orders' }),
    ]);
    expect(doc.items[0].items[0].http.auth).toMatchObject({ type: 'oauth2' });
    expect(doc.config.environments.map((e: any) => e.name)).toEqual([
      'dev',
      'prod',
    ]);
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('skipping invalid broken.bru'),
    );
  });

  it('produces the same document on every run', () => {
    expect(
      buildDefinition(bruTree(), bruManifest, URL, logger).definition,
    ).toBe(buildDefinition(bruTree(), bruManifest, URL, logger).definition);
  });

  it('builds the definition from an OpenCollection yml collection', () => {
    const tree = new Map([
      [
        'opencollection.yml',
        'opencollection: 1.0.0\ninfo:\n  name: Payments\n  version: 2.1.0\n',
      ],
      [
        'charges.yml',
        `info:
  name: charges
  type: http
  seq: 1
http:
  method: GET
  url: https://api.example.com/charges
`,
      ],
    ]);

    const result = buildDefinition(tree, ymlManifest, URL, logger);

    expect(result.requestCount).toBe(1);
    const doc = yaml.load(result.definition!) as any;
    expect(doc.info).toMatchObject({ name: 'Payments', version: '2.1.0' });
    expect(doc.items[0].info.name).toBe('charges');
  });

  it('extracts the collection docs from a bru collection', () => {
    const tree = bruTree();
    tree.set('collection.bru', 'docs {\n  # Payments\n}\n');

    expect(buildDefinition(tree, bruManifest, URL, logger).docs).toBe(
      '# Payments',
    );
  });

  it('extracts the collection docs from an OpenCollection yml collection', () => {
    const tree = new Map([
      [
        'opencollection.yml',
        'opencollection: 1.0.0\ninfo:\n  name: Payments\ndocs:\n  content: "# Payments"\n  type: text/markdown\n',
      ],
    ]);

    expect(buildDefinition(tree, ymlManifest, URL, logger).docs).toBe(
      '# Payments',
    );
  });

  it('degrades to an omitted definition when the collection cannot be read', () => {
    const result = buildDefinition(
      new Map([['bruno.json', '{']]),
      bruManifest,
      URL,
      logger,
    );

    expect(result).toEqual({ definitionOmitted: 'error' });
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('could not generate the OpenCollection'),
    );
  });
});

describe('extractDocs', () => {
  it('reads string docs', () => {
    expect(extractDocs('# Docs')).toBe('# Docs');
  });

  it('reads the content of markdown docs', () => {
    expect(extractDocs({ content: '# Docs', type: 'text/markdown' })).toBe(
      '# Docs',
    );
  });

  it('skips blank or missing docs', () => {
    expect(extractDocs('  \n')).toBeUndefined();
    expect(
      extractDocs({ content: ' ', type: 'text/markdown' }),
    ).toBeUndefined();
    expect(extractDocs({ type: 'text/markdown' })).toBeUndefined();
    expect(extractDocs(null)).toBeUndefined();
    expect(extractDocs(undefined)).toBeUndefined();
  });
});
