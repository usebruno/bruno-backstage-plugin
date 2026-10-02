import { TreeIdentity } from '../types';

export interface ParsedRepoUrl {
  owner: string;
  repo: string;
  /** The explicit ref from the URL, when the grammar carries one. */
  ref?: string;
  /** Path of the collection root within the repo; `''` = repo root. */
  subpath: string;
}

export type TreeIdentityCheck =
  | {
      status: 'unchanged' | 'unknown';
    }
  | {
      status: 'changed';
      identity: TreeIdentity;
    };

export interface ScmProvider {
  readonly type: string;
  readonly label: string;
  normalizeUrl(url: string): string;
  parseRepoUrl(url: string): ParsedRepoUrl;
  composeCollectionUrl(
    normalizedRepoUrl: string,
    rootPrefixWithinInput: string,
    ref: string,
  ): string;

  repoRootFromUrl(url: string): string;
  resolveDefaultBranch(url: string): Promise<string>;
  composeFileUrl(normalizedUrl: string, ref: string, filePath: string): string;
  checkTreeIdentity?(
    url: string,
    cached: TreeIdentity | null,
  ): Promise<TreeIdentityCheck>;
}

export type ScmFileTree = Map<string, string>;
