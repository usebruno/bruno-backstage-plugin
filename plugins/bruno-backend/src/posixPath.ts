/** Joins POSIX path parts, skipping empty ones. */
export function joinPosix(...parts: string[]): string {
  return parts.filter(p => p !== '').join('/');
}

/** The directory part of a POSIX path, or `''` for a bare filename. */
export function posixDirname(p: string): string {
  const idx = p.lastIndexOf('/');
  return idx === -1 ? '' : p.slice(0, idx);
}

/** The filename part of a POSIX path, or the whole string with no `/`. */
export function posixBaseName(p: string): string {
  const idx = p.lastIndexOf('/');
  return idx === -1 ? p : p.slice(idx + 1);
}
