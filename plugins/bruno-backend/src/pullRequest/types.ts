export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

export interface NewBranchFile {
  baseCommit: string;
  branch: string;
  message: string;
  path: string;
  content: string;
}

export interface PullRequestDetails {
  branch: string;
  baseBranch: string;
  title: string;
  description: string;
}

export interface PullRequestHost {
  readonly label: string;
  defaultBranch(): Promise<string>;
  branchHead(branch: string): Promise<string | undefined>;
  fileExists(commit: string, path: string): Promise<boolean>;
  commitFileToNewBranch(file: NewBranchFile): Promise<void>;
  openPullRequest(
    details: PullRequestDetails,
  ): Promise<{ link: string; number: number }>;
  deleteBranch(branch: string): Promise<void>;
}
