export type GitSnapshotChangeKind = 'added' | 'modified' | 'deleted';

export interface GitSnapshotFile {
  path: string;
  kind: GitSnapshotChangeKind;
}

export interface GitSnapshotDiff {
  path: string;
  added: number;
  deleted: number;
}

export interface GitRemoteState {
  fetchedAt: number | null;
  error: string | null;
}

export interface GitSnapshot {
  root: string;
  revision: number;
  generatedAt: number;
  branch: string;
  staged: GitSnapshotFile[];
  unstaged: GitSnapshotFile[];
  committedFiles: string[];
  fileStatus: Record<string, 'added' | 'modified'>;
  diffTotals: { added: number; deleted: number };
  topDiffs: GitSnapshotDiff[];
  unpushedCount: number;
  remote: GitRemoteState;
}

export type GitSnapshotBody = Omit<GitSnapshot, 'revision' | 'generatedAt'>;