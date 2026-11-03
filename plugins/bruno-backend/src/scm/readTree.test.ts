import { UrlReaderService } from '@backstage/backend-plugin-api';
import { mockServices } from '@backstage/backend-test-utils';
import { readTreeWithEtag } from './readTree';

const URL = 'https://github.com/o/r/tree/main/pets';

function setup(paths: string[], etag = 'tree-etag') {
  const files = paths.map(path => ({
    path,
    content: jest.fn(async () => Buffer.from(`content of ${path}`, 'utf-8')),
  }));
  const readTree = jest.fn(async () => ({
    etag,
    files: async () => files,
  }));
  const reader = {
    readUrl: jest.fn(),
    readTree,
    search: jest.fn(),
  } as unknown as UrlReaderService;
  const logger = mockServices.logger.mock();
  return { reader, readTree, logger, files };
}

describe('readTreeWithEtag', () => {
  it('reads the tree without an etag and returns the filtered files', async () => {
    const { reader, readTree, logger, files } = setup([
      'bruno.json',
      'requests\\get.bru',
      'src/index.ts',
    ]);

    const result = await readTreeWithEtag(reader, URL, logger);

    expect(readTree).toHaveBeenCalledWith(URL, undefined);
    expect(logger.info).toHaveBeenCalledWith(expect.stringContaining(URL));
    expect(result.etag).toBe('tree-etag');
    expect(Array.from(result.files.entries())).toEqual([
      ['bruno.json', 'content of bruno.json'],
      ['requests/get.bru', 'content of requests\\get.bru'],
    ]);
    expect(files[2].content).not.toHaveBeenCalled();
  });

  it('passes the etag to the reader when revalidating', async () => {
    const { reader, readTree, logger } = setup(['a.bru'], 'next-etag');

    const result = await readTreeWithEtag(reader, URL, logger, 'prev-etag');

    expect(readTree).toHaveBeenCalledWith(URL, { etag: 'prev-etag' });
    expect(logger.debug).toHaveBeenCalledWith(expect.stringContaining(URL));
    expect(result.etag).toBe('next-etag');
  });

  it('treats a null etag as a fresh read', async () => {
    const { reader, readTree, logger } = setup([]);

    const result = await readTreeWithEtag(reader, URL, logger, null);

    expect(readTree).toHaveBeenCalledWith(URL, undefined);
    expect(result.files.size).toBe(0);
  });
});
