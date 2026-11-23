export const OPEN_COLLECTION_YML = 'opencollection.yml';
export const BRUNO_JSON = 'bruno.json';

function isFile(relPath: string, fileName: string): boolean {
  return relPath === fileName || relPath.endsWith(`/${fileName}`);
}

export function isBrunoManifest(relPath: string): boolean {
  return isFile(relPath, BRUNO_JSON);
}

function isCollectionFile(relPath: string): boolean {
  return (
    relPath.endsWith('.bru') ||
    relPath.endsWith('.yml') ||
    relPath.endsWith('.yaml') ||
    isBrunoManifest(relPath) ||
    /(^|\/)readme\.md$/i.test(relPath)
  );
}

export function selectCollectionFiles(paths: Iterable<string>): string[] {
  return Array.from(paths).filter(isCollectionFile).sort();
}
