import { joinPosix } from '../posixPath';
import type { ParsedRepoUrl } from './types';

export function normalizePathStyleUrl(url: string): string {
  const u = new URL(url.trim());
  u.hostname = u.hostname.toLowerCase();
  u.hash = '';
  u.search = '';
  let normalizedPath = u.pathname.replace(/\/{2,}/g, '/');
  if (normalizedPath.length > 1 && normalizedPath.endsWith('/')) {
    normalizedPath = normalizedPath.slice(0, -1);
  }
  return `${u.protocol}//${u.host}${normalizedPath}`;
}

export function originPlusSegments(url: string, depth: number): string {
  try {
    const u = new URL(url);
    const seg = u.pathname.split('/').filter(Boolean);
    if (seg.length < depth) {
      return url;
    }
    return `${u.origin}/${seg.slice(0, depth).join('/')}`;
  } catch {
    return url;
  }
}

export function assertSingleSegmentRef(ref: string, provider: string): void {
  if (ref.includes('/')) {
    throw new Error(
      `${provider} ref "${ref}" contains a slash, which this URL grammar cannot ` +
        `represent unambiguously. Use a ref without a slash, or point the ` +
        `collection at a repository whose default branch has none.`,
    );
  }
}

export function decodeSubpath(subpath: string) {
  return subpath.split('/').map(decodeURIComponent).join('/');
}

export function safeHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export function composePathStyleCollectionUrl(args: {
  normalizedRepoUrl: string;
  rootPrefixWithinInput: string;
  ref: string;
  parseRepoUrl: (url: string) => ParsedRepoUrl;
  view: string;
  provider: string;
}): string {
  const {
    normalizedRepoUrl,
    rootPrefixWithinInput,
    ref,
    parseRepoUrl,
    view,
    provider,
  } = args;

  const u = new URL(normalizedRepoUrl);
  const {
    owner,
    repo,
    subpath: inputSubpath,
  } = parseRepoUrl(normalizedRepoUrl);
  const projectPath = joinPosix(owner, repo);
  const fullSubpath = joinPosix(inputSubpath, rootPrefixWithinInput);

  if (fullSubpath === '') {
    return `${u.protocol}//${u.host}/${projectPath}`;
  }
  assertSingleSegmentRef(ref, provider);
  return `${u.protocol}//${u.host}/${projectPath}/${view}/${ref}/${fullSubpath}`;
}
