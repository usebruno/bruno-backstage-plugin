import { mockServices } from '@backstage/backend-test-utils';
import { NotFoundError, NotModifiedError } from '@backstage/errors';
import { detectManifest, isNotFound, isNotModified } from './utils';

const URL = 'https://github.com/o/r';
const notAnError: unknown = 'bad';

function detect(entries: Record<string, string>) {
  const logger = mockServices.logger.mock();
  const result = detectManifest(new Map(Object.entries(entries)), URL, logger);
  return { result, logger };
}

describe('detectManifest', () => {
  it('returns null without a root manifest', () => {
    expect(
      detect({ 'sub/bruno.json': '{}', 'sub/opencollection.yml': '' }).result,
    ).toBeNull();
  });

  it('prefers opencollection.yml over bruno.json', () => {
    expect(
      detect({
        'bruno.json': '{"name":"b"}',
        'opencollection.yml': 'info:\n  name: o\n',
      }).result,
    ).toEqual({
      format: 'opencollection',
      manifestPath: 'opencollection.yml',
      rootPrefix: '',
      name: 'o',
      title: 'o',
      version: undefined,
      description: undefined,
    });
  });

  it('extracts opencollection metadata', () => {
    expect(
      detect({
        'opencollection.yml': [
          'info:',
          '  name: "  My_Great API Collection!  "',
          '  version: 1.5',
          '  summary: |',
          '',
          '    First line',
          '    Second line',
        ].join('\n'),
      }).result,
    ).toMatchObject({
      name: 'my-great-api-collection',
      title: 'My_Great API Collection!',
      version: '1.5',
      description: 'First line',
    });
  });

  it('splits camelCase names when kebab-casing', () => {
    expect(
      detect({ 'opencollection.yml': 'info:\n  name: petStoreAPI\n' }).result,
    ).toMatchObject({ name: 'pet-store-api' });
  });

  it('handles an empty or info-less opencollection.yml', () => {
    expect(detect({ 'opencollection.yml': '' }).result).toEqual({
      format: 'opencollection',
      manifestPath: 'opencollection.yml',
      rootPrefix: '',
      name: undefined,
      title: undefined,
      version: undefined,
      description: undefined,
    });
    expect(detect({ 'opencollection.yml': 'other: 1\n' }).result).toMatchObject(
      { name: undefined },
    );
  });

  it('warns and returns bare metadata on invalid yaml', () => {
    const { result, logger } = detect({ 'opencollection.yml': 'info: [' });
    expect(result).toEqual({
      format: 'opencollection',
      manifestPath: 'opencollection.yml',
      rootPrefix: '',
    });
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining(`Could not parse opencollection.yml at ${URL}`),
    );
  });

  it('stringifies non-Error yaml failures', () => {
    const yaml = require('js-yaml');
    const spy = jest.spyOn(yaml, 'load').mockImplementation(() => {
      throw notAnError;
    });
    const { logger } = detect({ 'opencollection.yml': 'x' });
    expect(logger.warn).toHaveBeenCalledWith(
      `Could not parse opencollection.yml at ${URL}: bad`,
    );
    spy.mockRestore();
  });

  it('extracts bruno.json metadata', () => {
    expect(
      detect({
        'bruno.json': JSON.stringify({
          name: 'Bru',
          version: 3,
          description: 'Desc\nmore',
        }),
      }).result,
    ).toEqual({
      format: 'bru',
      manifestPath: 'bruno.json',
      rootPrefix: '',
      name: 'bru',
      title: 'Bru',
      version: '3',
      description: 'Desc',
    });
  });

  it('warns on invalid bruno.json', () => {
    const { result, logger } = detect({ 'bruno.json': '{' });
    expect(result).toEqual({
      format: 'bru',
      manifestPath: 'bruno.json',
      rootPrefix: '',
    });
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining(`Could not parse bruno.json at ${URL}`),
    );
  });

  it('stringifies non-Error JSON failures', () => {
    const spy = jest.spyOn(JSON, 'parse').mockImplementation(() => {
      throw notAnError;
    });
    const { logger } = detect({ 'bruno.json': 'x' });
    spy.mockRestore();
    expect(logger.warn).toHaveBeenCalledWith(
      `Could not parse bruno.json at ${URL}: bad`,
    );
  });

  it.each(['null', '"x"', '5'])('ignores non-object bruno.json %s', raw => {
    const { result, logger } = detect({ 'bruno.json': raw });
    expect(result).toEqual({
      format: 'bru',
      manifestPath: 'bruno.json',
      rootPrefix: '',
    });
    expect(logger.warn).toHaveBeenCalledWith(
      `Ignoring non-object bruno.json at ${URL}`,
    );
  });

  it('drops fields of the wrong type', () => {
    expect(
      detect({
        'bruno.json': JSON.stringify({
          name: 42,
          version: { major: 1 },
          description: ['x'],
        }),
      }).result,
    ).toMatchObject({
      name: undefined,
      title: undefined,
      version: undefined,
      description: undefined,
    });
    expect(
      detect({ 'bruno.json': JSON.stringify({ version: null }) }).result,
    ).toMatchObject({ version: undefined });
  });

  it('drops blank labels and descriptions', () => {
    expect(
      detect({
        'bruno.json': JSON.stringify({
          name: '   ',
          version: ' ',
          description: '\n  \n',
        }),
      }).result,
    ).toMatchObject({
      title: undefined,
      version: undefined,
      description: undefined,
    });
  });

  it('truncates long labels and descriptions', () => {
    const result = detect({
      'bruno.json': JSON.stringify({
        name: 'a'.repeat(300),
        description: 'd'.repeat(1200),
      }),
    }).result!;
    expect(result.title).toHaveLength(255);
    expect(result.name).toHaveLength(255);
    expect(result.description).toHaveLength(1000);
  });
});

describe('error guards', () => {
  it('detects NotModifiedError by class or name', () => {
    expect(isNotModified(new NotModifiedError())).toBe(true);
    expect(isNotModified({ name: 'NotModifiedError' })).toBe(true);
    expect(isNotModified(new Error('x'))).toBe(false);
    expect(isNotModified(undefined)).toBe(false);
  });

  it('detects NotFoundError by class or name', () => {
    expect(isNotFound(new NotFoundError())).toBe(true);
    expect(isNotFound({ name: 'NotFoundError' })).toBe(true);
    expect(isNotFound(new Error('x'))).toBe(false);
    expect(isNotFound(null)).toBe(false);
  });
});
