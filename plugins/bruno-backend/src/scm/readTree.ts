import {
  LoggerService,
  UrlReaderService,
  UrlReaderServiceReadTreeResponse,
} from '@backstage/backend-plugin-api';
import { ScmFileTree } from './types';
import { selectCollectionFiles } from './treeFilter';

export async function readTreeWithEtag(
  reader: UrlReaderService,
  url: string,
  logger: LoggerService,
  etag?: string | null,
) {
  if (etag) {
    logger.debug(`Revalidating Bruno collection tree (ETag): ${url}`);
  } else {
    logger.info(`Reading Bruno collection tree via UrlReader: ${url}`);
  }

  const response: UrlReaderServiceReadTreeResponse = await reader.readTree(
    url,
    etag ? { etag } : undefined,
  );
  const treeFiles = await response.files();

  const byPath = new Map(
    treeFiles.map(file => [file.path.split('\\').join('/'), file]),
  );

  const files: ScmFileTree = new Map();
  for (const rel of selectCollectionFiles(byPath.keys())) {
    const buffer = await byPath.get(rel)!.content();
    files.set(rel, buffer.toString('utf-8'));
  }
  return { files, etag: response.etag };
}
