import { mockServices } from '@backstage/backend-test-utils';
import { ConfigReader } from '@backstage/config';
import { JsonObject } from '@backstage/types';
import {
  getCacheConfig,
  isRuntimeWritesAllowed,
  readBrunoCollections,
  readRefreshSeconds,
} from './brunoConfig';

describe('getCacheConfig', () => {
  it('uses the defaults when unset', () => {
    expect(
      getCacheConfig(new ConfigReader({}), mockServices.logger.mock()),
    ).toEqual({ ttlMs: 60000, failureTtlMs: 60000, maxSize: 100 });
  });

  it('reads configured values', () => {
    expect(
      getCacheConfig(
        new ConfigReader({
          bruno: {
            cacheTtlSeconds: 5,
            failureTtlSeconds: 2,
            maxCacheSize: 7.9,
          },
        }),
        mockServices.logger.mock(),
      ),
    ).toEqual({ ttlMs: 5000, failureTtlMs: 2000, maxSize: 7 });
  });

  it('warns and falls back on non-positive, non-finite or invalid values', () => {
    const logger = mockServices.logger.mock();
    expect(
      getCacheConfig(
        new ConfigReader({
          bruno: {
            cacheTtlSeconds: 0,
            failureTtlSeconds: Infinity,
            maxCacheSize: 'many',
          },
        }),
        logger,
      ),
    ).toEqual({ ttlMs: 60000, failureTtlMs: 60000, maxSize: 100 });
    expect(logger.warn).toHaveBeenCalledWith(
      'Ignoring bruno.cacheTtlSeconds=0: must be a positive number, using 60',
    );
    expect(logger.warn).toHaveBeenCalledWith(
      'Ignoring bruno.failureTtlSeconds=Infinity: must be a positive number, using 60',
    );
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringMatching(/^Ignoring bruno\.maxCacheSize: .+, using 100$/),
    );
  });
});

describe('readBrunoCollections', () => {
  function read(bruno?: JsonObject, withLogger = true) {
    const logger = mockServices.logger.mock();
    const config = new ConfigReader(bruno === undefined ? {} : { bruno });
    return {
      result: readBrunoCollections(config, withLogger ? logger : undefined),
      logger,
    };
  }

  it('returns nothing without bruno config or collections', () => {
    expect(read().result).toEqual([]);
    expect(read({}).result).toEqual([]);
  });

  it('reads valid entries and normalizes partOf', () => {
    expect(
      read({
        collections: [
          {
            type: 'url',
            name: 'a',
            url: 'https://x/a',
            partOf: 'api:a',
            owner: 'group:team',
            title: 'Pets A',
          },
          { type: 'url', name: 'b', url: 'https://x/b', partOf: ['api:b'] },
          { type: 'url', name: 'c', url: 'https://x/c', partOf: ['api:c', 1] },
          { type: 'url', name: 'd', url: 'https://x/d' },
        ],
      }).result,
    ).toEqual([
      {
        type: 'url',
        name: 'a',
        url: 'https://x/a',
        partOf: ['api:a'],
        owner: 'group:team',
        title: 'Pets A',
      },
      {
        type: 'url',
        name: 'b',
        url: 'https://x/b',
        partOf: ['api:b'],
        owner: undefined,
        title: undefined,
      },
      {
        type: 'url',
        name: 'c',
        url: 'https://x/c',
        partOf: [],
        owner: undefined,
        title: undefined,
      },
      {
        type: 'url',
        name: 'd',
        url: 'https://x/d',
        partOf: [],
        owner: undefined,
        title: undefined,
      },
    ]);
  });

  it('skips unsupported types', () => {
    const { result, logger } = read({
      collections: [{ type: 'github', name: 'a', url: 'https://x/a' }],
    });
    expect(result).toEqual([]);
    expect(logger.error).toHaveBeenCalledWith(
      'bruno.collections[0]: unsupported type "github" (only "url" is supported); skipping.',
    );
  });

  it('skips entries with missing required fields', () => {
    const { result, logger } = read({
      collections: [
        { type: 'url', url: 'https://x/a' },
        { type: 'url', name: 'b' },
        { name: 'c', url: 'https://x/c' },
        { type: 'url', name: 'd', url: 'https://x/d' },
      ],
    });
    expect(result.map(c => c.name)).toEqual(['d']);
    expect(logger.error).toHaveBeenCalledTimes(3);
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringMatching(/^bruno\.collections\[0\]: .*name.*; skipping\.$/),
    );
  });

  it('works without a logger', () => {
    expect(
      read(
        {
          collections: [
            { type: 'github', name: 'a', url: 'https://x/a' },
            { type: 'url', url: 'https://x/b' },
          ],
        },
        false,
      ).result,
    ).toEqual([]);
  });
});

describe('isRuntimeWritesAllowed', () => {
  it('defaults to false and reads the flag', () => {
    expect(isRuntimeWritesAllowed(new ConfigReader({}))).toBe(false);
    expect(
      isRuntimeWritesAllowed(
        new ConfigReader({ bruno: { allowRuntimeWrites: true } }),
      ),
    ).toBe(true);
    expect(
      isRuntimeWritesAllowed(
        new ConfigReader({ bruno: { allowRuntimeWrites: false } }),
      ),
    ).toBe(false);
  });
});

describe('readRefreshSeconds', () => {
  it('defaults when unset and reads the configured frequency', () => {
    expect(readRefreshSeconds(new ConfigReader({}))).toBe(1800);
    expect(
      readRefreshSeconds(
        new ConfigReader({ bruno: { schedule: { frequencySeconds: 15 } } }),
      ),
    ).toBe(15);
  });
});
