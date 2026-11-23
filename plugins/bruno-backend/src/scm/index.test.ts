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

  it.each([
    ['https://git.other.io/o/r', 'git.other.io'],
    ['https://dev.azure.com/o/p/_git/r', 'dev.azure.com'],
  ])('refuses %s without a supported SCM integration', (url, host) => {
    expect(() => registry.byUrl(url)).toThrow(
      `Bruno cannot read repositories on ${host}. Configure a GitHub, ` +
        'GitLab or Bitbucket Cloud integration for it.',
    );
  });

  it('rejects a malformed url', () => {
    expect(() => registry.byUrl('not a url')).toThrow('Invalid URL');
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
