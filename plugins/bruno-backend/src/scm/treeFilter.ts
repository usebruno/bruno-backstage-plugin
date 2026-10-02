export const OPEN_COLLECTION_YAML = 'opencollection.yaml';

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
    relPath.endsWith('bruno.json') ||
    relPath.endsWith('.yml') ||
    relPath.endsWith('.yaml') ||
    isOpenCollectionManifest(relPath) ||
    /(^|\/)readme\.md$/i.test(relPath)
  );
}

export function selectCollectionFiles(paths: Iterable<string>): string[] {
  const all = Array.from(paths);

  const yamlManifestDirs: string[] = [];
  for (const relPath of all) {
    if (
      relPath === OPEN_COLLECTION_YAML ||
      relPath.endsWith(`/${OPEN_COLLECTION_YAML}`)
    ) {
      yamlManifestDirs.push(dirOf(relPath));
    }
  }

  const selected: string[] = [];
  for (const relPath of all) {
    if (
      isCollectionFile(relPath) ||
      (relPath.endsWith('.yaml') &&
        yamlManifestDirs.some(dir => isAtOrBelow(relPath, dir)))
    ) {
      selected.push(relPath);
    }
  }
  return selected.sort();
}

function dirOf(relPath: string): string {
  const idx = relPath.lastIndexOf('/');
  return idx === -1 ? '' : relPath.slice(0, idx);
}

function isAtOrBelow(relPath: string, dir: string): boolean {
  return dir === '' || relPath.startsWith(`${dir}/`);
}
