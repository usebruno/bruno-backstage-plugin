import { ConfigReader } from '@backstage/config';
import { ScmIntegrations } from '@backstage/integration';
import { createScmProviderRegistry, inferTypeFromHost } from '.';

const registry = createScmProviderRegistry(
  ScmIntegrations.fromConfig(
    new ConfigReader({
      integrations: {
        gitlab: [
          { host: 'code.acme.io', apiBaseUrl: 'https://code.acme.io/api/v4' },
        ],
      },
    }),
  ),
);

describe('createScmProviderRegistry', () => {
  it.each([
    ['https://github.com/o/r', 'github'],
    ['https://gitlab.com/g/r', 'gitlab'],
    ['https://bitbucket.org/w/r', 'bitbucketCloud'],
    ['https://code.acme.io/g/r', 'gitlab'],
    ['https://gitlab.other.io/g/r', 'gitlab'],
    ['https://bitbucket.other.io/w/r', 'bitbucketCloud'],
  ])('picks the provider for %s', (url, type) => {
    expect(registry.byUrl(url).type).toBe(type);
  });

  it('refuses a host with no integration and no recognisable name', () => {
    expect(() => registry.byUrl('https://git.other.io/o/r')).toThrow(
      'No supported source control integration is configured for https://git.other.io/o/r.',
    );
  });
});

describe('inferTypeFromHost', () => {
  it.each([
    ['https://GitHub.com/o/r', 'github'],
    ['https://github.acme.io/o/r', 'github'],
    ['https://gitlab.com/g/r', 'gitlab'],
    ['https://bitbucket.org/w/r', 'bitbucketCloud'],
    ['https://scm.acme.io/o/r', null],
    ['not a url', null],
  ])('infers %s as %s', (url, type) => {
    expect(inferTypeFromHost(url)).toBe(type);
  });
});
