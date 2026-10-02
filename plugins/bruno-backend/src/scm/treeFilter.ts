export const OPEN_COLLECTION_YML = 'opencollection.yml';
export const BRUNO_JSON = 'bruno.json';

function isFile(relPath: string, fileName: string): boolean {
  return relPath === fileName || relPath.endsWith(`/${fileName}`);
}

export function isOpenCollectionManifest(relPath: string): boolean {
  return isFile(relPath, OPEN_COLLECTION_YML);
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
  const all = Array.from(paths);

  const openCollectionDirs = all.filter(isOpenCollectionManifest).map(dirOf);

  return all
    .filter(
      relPath =>
        isCollectionFile(relPath) ||
        (relPath.endsWith('.yaml') &&
          openCollectionDirs.some(dir => isAtOrBelow(relPath, dir))),
    )
    .sort();
}

function dirOf(relPath: string): string {
  const idx = relPath.lastIndexOf('/');
  return idx === -1 ? '' : relPath.slice(0, idx);
}

function isAtOrBelow(relPath: string, dir: string): boolean {
  return dir === '' || relPath.startsWith(`${dir}/`);
}
