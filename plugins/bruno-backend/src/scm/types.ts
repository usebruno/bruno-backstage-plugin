import { TreeIdentity } from '../types';

export interface ParsedRepoUrl {
  owner: string;
  repo: string;
  ref?: string;
  subpath: string;
}

export type TreeIdentityCheck =
  | {
      status: 'unknown';
    }
  | {
      status: 'unchanged';
      identity?: TreeIdentity;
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
  treeExists(normalizedUrl: string, ref: string): Promise<boolean>;
  checkTreeIdentity?(
    url: string,
    cached: TreeIdentity | null,
  ): Promise<TreeIdentityCheck>;
}

export type ScmFileTree = Map<string, string>;

export interface Commit {
  sha: string;
}

export interface Repository {
  default_branch?: unknown;
}

export type ConditionalGetResult<T = Commit[]> =
  | { kind: 'not-modified' }
  | { kind: 'ok'; httpEtag: string | null; body: T }
  | { kind: 'failed'; message: string; status?: number };
