/**
 * ------------------------------------------------------------------
 * Code API
 * ------------------------------------------------------------------
 * Nơi duy nhất gọi API của Code server: type, HTTP/WebSocket client
 * và codeApi (mỗi hàm là một endpoint, gom theo nhóm).
 * ------------------------------------------------------------------
 */

import { createApiClient } from '@renderer/utils/http-client';
import { resolveServiceBaseUrl } from '@renderer/utils/resolve-service-base-url';

// ─── Types ─────────────────────────────────────────────────────────────────

export type Outcome<T = object> = ({ ok: true } & T) | { ok: false; error: string; code?: string };

// Mirror of code/src/domain/api-types.ts
export interface DirEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  mtime: number;
}

export interface FileStat {
  size: number;
  isDirectory: boolean;
  isFile: boolean;
  mtime: number;
  ctime: number;
}

export interface TreeNode {
  name: string;
  type: 'file' | 'folder';
  size?: number;
  children?: TreeNode[];
}

export interface SquareImage {
  path: string;
  name: string;
  width: number;
  height: number;
  size: number;
}

export interface ReadDirEntry {
  name: string;
  type: 'file' | 'folder';
  size?: number;
}

export interface CodeWorkspacePanel {
  id: string;
  type: string;
  title?: string;
  content?: string | null;
  filePath?: string | null;
  cwd?: string | null;
  providerId?: string | null;
  zencliConversationId?: string | null;
  zencliLastActiveAt?: number | null;
  agentConversationId?: string | null;
  agentTitle?: string | null;
  workflowAgentId?: string | null;
  pinned?: boolean;
}

export interface CodeWorkspaceInput {
  panels?: CodeWorkspacePanel[];
  layout?: unknown;
  activePanelId?: string | null;
}

export interface CodeSession {
  id: string;
  worktreeId: string;
  title: string;
  layout: unknown;
  activePanelId: string | null;
  panels?: CodeWorkspacePanel[];
  createdAt: string;
  updatedAt: string;
}

export interface CodeSessionInput {
  id?: string;
  worktreeId?: string;
  projectId?: string;
  worktreePath?: string;
  title?: string;
}

export interface CodeWorktree {
  id: string;
  projectId: string;
  path: string;
  branch: string;
  visible: boolean;
  searchTerm: string;
  session?: CodeSession | null;
}

export interface CodeProject {
  id: string;
  logo: string | null;
  name: string;
  repositoryUrl?: string | null;
  groupId?: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  worktrees: CodeWorktree[];
}

export type CodeWorktreeInput = Partial<
  Pick<CodeWorktree, 'path' | 'branch' | 'visible' | 'searchTerm'>
>;

export interface CodeProjectInput {
  id?: string;
  name?: string;
  logo?: string | null;
  repositoryUrl?: string | null;
  groupId?: string | null;
  sortOrder?: number;
  worktrees?: CodeWorktreeInput[];
}

export interface CodeTask {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: 'todo' | 'progress' | 'done';
  priority: 'low' | 'medium' | 'high';
  sessionId: string | null;
  branchName: string | null;
  startDate: number | null;
  startTime: string | null;
  endDate: number | null;
  endTime: string | null;
  archived: boolean;
  workflowId: string | null;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
  tags: Array<{ id: string; label: string; color: string }>;
  checklist: Array<{ id: string; text: string; done: boolean }>;
  attachments: Array<{ path: string; kind: 'file' | 'folder' }>;
  dependsOn: string[];
}

export interface CodeTaskInput {
  title: string;
  description?: string;
  status?: 'todo' | 'progress' | 'done';
  priority?: 'low' | 'medium' | 'high';
  sessionId?: string | null;
  branchName?: string | null;
  startDate?: number | null;
  startTime?: string | null;
  endDate?: number | null;
  endTime?: string | null;
  tags?: Array<{ id?: string; label: string; color: string }>;
  checklist?: Array<{ id?: string; text: string; done: boolean }>;
  attachments?: Array<{ path: string; kind: 'file' | 'folder' }>;
  dependsOn?: string[];
}

export interface CodeTaskUpdateInput extends Partial<CodeTaskInput> {
  archived?: boolean;
  workflowId?: string | null;
  sortOrder?: number;
}

export interface CodeWorkflow {
  id: string;
  taskId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

// Mirror of code/src/domain/api-types.ts (GitStatusResult = GitStatusPayload)
export interface GitStatusResult {
  files: Record<string, 'added' | 'modified' | 'deleted'>;
  output: string;
  diffStats: Record<string, { added: number; deleted: number }>;
  unpushedCommits: string[];
  committedFiles: string[];
  branch: string;
}

export interface GitErr {
  error?: string;
}

export interface GitLogCommit {
  hash: string;
  parents: string[];
  author: string;
  email: string;
  date: number;
  refs: string[];
  subject: string;
}

export type GitLogResult = { commits: GitLogCommit[] } & GitErr;

export interface GitChangedInOtherBranchesResult {
  files: Record<string, string[]>;
}

export interface GitRemoteDiffResult {
  files: Set<string>;
}

export interface GitSyncFile {
  path: string;
  status: 'added' | 'modified' | 'deleted';
  added: number;
  deleted: number;
}

export interface GitWorktreePreview {
  ignoredPaths: string[];
  hasGitignore: boolean;
  changedFiles: number;
  sizes?: Record<string, number>;
  cancelled?: boolean;
}

export interface GitWorktreePreviewProgress {
  done: number;
  total: number;
  scanned: number;
  label: string;
}

export interface GitCreateBranchProgress {
  step: 'worktree' | 'local' | 'copy';
  current?: number;
  total?: number;
  bytesDone?: number;
  bytesTotal?: number;
  label?: string;
}

export interface GitCreateBranchInput {
  newBranch: string;
  sourceBranch: string;
  mode: 'latest-commit' | 'local' | 'commit';
  copyPaths?: string[];
  targetDir?: string;
  useExisting?: boolean;
  commitSha?: string;
}

export type GitCreateBranchResult =
  { error: string } | { error?: undefined; branch: string; path: string; warning?: string };

// ─── Client ────────────────────────────────────────────────────────────────

export const getCodeServiceUrl = (): Promise<string> => resolveServiceBaseUrl('code');

export const codeHttp = createApiClient('code');

export async function createCodeSocket(path: string): Promise<WebSocket> {
  const base = await getCodeServiceUrl();
  return new WebSocket(`${base.replace(/^http/, 'ws')}${path}`);
}

// ─── projects ──────────────────────────────────────────────────────────────

const projectsApi = {
  list: () => codeHttp.send<CodeProject[]>('GET', '/projects'),
  get: (id: string) => codeHttp.send<CodeProject>('GET', `/projects/${id}`),
  create: (input: CodeProjectInput & { name: string }) =>
    codeHttp.send<CodeProject>('POST', '/projects', input),
  update: (id: string, input: CodeProjectInput) =>
    codeHttp.send<CodeProject>('PUT', `/projects/${id}`, input),
  saveAll: (projects: CodeProjectInput[]) =>
    codeHttp.send<CodeProject[]>('PUT', '/projects', { projects }),
  remove: (id: string) => codeHttp.send<{ deleted: boolean }>('DELETE', `/projects/${id}`),
};

// ─── sessions ──────────────────────────────────────────────────────────────

const sessionsApi = {
  create: (input: CodeSessionInput) => codeHttp.send<CodeSession>('POST', '/sessions', input),
  update: (id: string, input: CodeSessionInput) =>
    codeHttp.send<CodeSession>('PUT', `/sessions/${id}`, input),
  saveWorkspace: (id: string, input: CodeWorkspaceInput) =>
    codeHttp.send<CodeSession>('PUT', `/sessions/${id}/workspace`, input),
  remove: (id: string) => codeHttp.send<{ deleted: boolean }>('DELETE', `/sessions/${id}`),
};

// ─── worktrees ─────────────────────────────────────────────────────────────

const worktreesApi = {
  list: (projectId: string) =>
    codeHttp.send<CodeWorktree[]>('GET', `/projects/${projectId}/worktrees`),
  create: (projectId: string, input: CodeWorktreeInput & { path: string }) =>
    codeHttp.send<CodeWorktree>('POST', `/projects/${projectId}/worktrees`, input),
  update: (projectId: string, id: string, input: CodeWorktreeInput) =>
    codeHttp.send<CodeWorktree>('PUT', `/projects/${projectId}/worktrees/${id}`, input),
  remove: (projectId: string, id: string) =>
    codeHttp.send<{ deleted: boolean }>('DELETE', `/projects/${projectId}/worktrees/${id}`),
};

// ─── tasks ─────────────────────────────────────────────────────────────────

const tasksApi = {
  list: (projectId: string) => codeHttp.send<CodeTask[]>('GET', `/projects/${projectId}/tasks`),
  get: (projectId: string, taskId: string) =>
    codeHttp.send<CodeTask>('GET', `/projects/${projectId}/tasks/${taskId}`),
  create: (projectId: string, input: CodeTaskInput) =>
    codeHttp.send<CodeTask>('POST', `/projects/${projectId}/tasks`, input),
  update: (projectId: string, taskId: string, input: CodeTaskUpdateInput) =>
    codeHttp.send<CodeTask>('PUT', `/projects/${projectId}/tasks/${taskId}`, input),
  remove: (projectId: string, taskId: string) =>
    codeHttp.send<{ deleted: boolean }>('DELETE', `/projects/${projectId}/tasks/${taskId}`),
};

// ─── workflows ─────────────────────────────────────────────────────────────

const workflowsApi = {
  get: (taskId: string) => codeHttp.send<CodeWorkflow>('GET', `/tasks/${taskId}/workflow`),
  create: (taskId: string, content: string) =>
    codeHttp.send<CodeWorkflow>('POST', `/tasks/${taskId}/workflow`, { content }),
  update: (taskId: string, oldContent: string, newContent: string) =>
    codeHttp.send<CodeWorkflow>('PUT', `/tasks/${taskId}/workflow`, { oldContent, newContent }),
};

// ─── fs ────────────────────────────────────────────────────────────────────

const fsApi = {
  homedir: () => codeHttp.send<string>('GET', '/fs/homedir'),
  listDir: (path: string) =>
    codeHttp.send<DirEntry[]>('GET', `/fs/list-dir?path=${encodeURIComponent(path)}`),
  readDir: async (path: string): Promise<ReadDirEntry[]> => {
    const entries = await codeHttp.send<DirEntry[]>(
      'GET',
      `/fs/list-dir?path=${encodeURIComponent(path)}`,
    );
    return entries.map((e) => ({
      name: e.name,
      type: e.isDirectory ? 'folder' : 'file',
      size: e.size,
    }));
  },
  writeFile: (path: string, content: string, allowSensitive = false, grantId?: string) =>
    codeHttp.send<{ success: boolean }>('POST', '/fs/write-file', {
      path,
      content,
      allowSensitive,
      grantId,
    }),
  readFile: (path: string, trusted = false, range?: { start: number; end?: number }) => {
    const q = new URLSearchParams({ path });
    q.set('_t', String(Date.now()));
    if (trusted) q.set('trusted', 'true');
    if (range) {
      q.set('start', String(range.start));
      if (range.end !== undefined) q.set('end', String(range.end));
    }
    return codeHttp.send<string>('GET', `/fs/read-file?${q.toString()}`);
  },
  grep: (
    searchTerm: string,
    target: { filePath?: string; folderPath?: string },
    options: { maxFiles?: number; maxFileSize?: number; exclude?: string[] } = {},
  ) =>
    codeHttp.send<{
      searchTerm: string;
      pattern: string;
      results: Record<string, { matches: Array<{ lineNumber: number; lineContent: string }> }>;
      totalFilesSearched: number;
      totalMatches: number;
      filesSkippedSize?: number;
    }>('POST', '/fs/grep', { searchTerm, ...target, ...options }),
  stat: (path: string, trusted = false) =>
    codeHttp.send<FileStat>(
      'GET',
      `/fs/stat?path=${encodeURIComponent(path)}${trusted ? '&trusted=true' : ''}`,
    ),
  tree: (
    path: string,
    depth = 1,
    options: { exclude?: string[]; excludeRoot?: string[]; hidden?: boolean } = {},
  ) => {
    const q = new URLSearchParams({ path, depth: String(depth) });
    if (options.exclude?.length) q.set('exclude', options.exclude.join(','));
    if (options.excludeRoot?.length) q.set('excludeRoot', options.excludeRoot.join(','));
    if (options.hidden === false) q.set('hidden', 'false');
    return codeHttp.send<TreeNode[]>('GET', `/fs/tree?${q.toString()}`);
  },
  findFiles: (
    root: string,
    pattern: string,
    options: { max?: number; exclude?: string[] } = {},
  ) => {
    const q = new URLSearchParams({ root, pattern });
    if (options.max) q.set('max', String(options.max));
    if (options.exclude?.length) q.set('exclude', options.exclude.join(','));
    return codeHttp.send<Array<{ path: string }>>('GET', `/fs/find-files?${q.toString()}`);
  },
  listProjectFiles: (root: string) =>
    codeHttp.send<{ files: string[] }>(
      'GET',
      `/fs/list-project-files?root=${encodeURIComponent(root)}`,
    ),
  quickOpen: (root: string, query: string, limit?: number) => {
    const q = new URLSearchParams({ root, query });
    if (limit) q.set('limit', String(limit));
    return codeHttp.send<{ files: string[] }>('GET', `/fs/quick-open?${q.toString()}`);
  },
  scanSquareImages: (root: string) =>
    codeHttp.send<SquareImage[]>('GET', `/fs/scan-square-images?root=${encodeURIComponent(root)}`),
  image: (path: string, side?: number) =>
    codeHttp.send<string | null>(
      'GET',
      `/fs/image?path=${encodeURIComponent(path)}${side ? `&side=${side}` : ''}`,
    ),
  downloadLogo: (url: string) =>
    codeHttp.send<{ success: boolean; path?: string; error?: string }>(
      'POST',
      '/projects/logo/download',
      { url },
    ),
  mkdir: (path: string) => codeHttp.send<{ success: boolean }>('POST', '/fs/mkdir', { path }),
  rename: (oldPath: string, newPath: string) =>
    codeHttp.send<{ success: boolean }>('POST', '/fs/rename', { oldPath, newPath }),
  copy: (src: string, dest: string) =>
    codeHttp.send<{ success: boolean }>('POST', '/fs/copy', { src, dest }),
  deleteFile: (path: string) =>
    codeHttp.send<{ success: boolean }>(
      'DELETE',
      `/fs/delete-file?path=${encodeURIComponent(path)}`,
    ),
  removeDir: (path: string) =>
    codeHttp.send<{ success: boolean }>(
      'DELETE',
      `/fs/remove-dir?path=${encodeURIComponent(path)}`,
    ),
  replaceAll: (
    files: string[],
    query: string,
    replacement: string,
    options: { caseSensitive?: boolean; wholeWord?: boolean; isRegex?: boolean } = {},
  ) =>
    codeHttp.send<{
      replacedFiles: number;
      replacedMatches: number;
      failed: Array<{ file: string; error: string }>;
    }>('POST', '/fs/replace-all', { files, query, replacement, options }),
  validatePaths: (paths: string[]) =>
    codeHttp.send<{ validCount: number; invalidPaths: string[] }>('POST', '/fs/validate-paths', {
      paths,
    }),
};

// ─── git ───────────────────────────────────────────────────────────────────

const gitApi = {
  snapshot: (root: string) =>
    codeHttp.send<unknown>('GET', `/git/snapshot?root=${encodeURIComponent(root)}`),
  status: (gitRoot: string) =>
    codeHttp.send<GitStatusResult>('GET', `/git/status?gitRoot=${encodeURIComponent(gitRoot)}`),
  ignoredPaths: (gitRoot: string) =>
    codeHttp.send<string[]>('GET', `/git/ignored-paths?gitRoot=${encodeURIComponent(gitRoot)}`),
  explorerState: (root: string, scope: string[], active: boolean) =>
    codeHttp.send<{
      files: Record<string, 'added' | 'modified' | 'deleted'>;
      visible: Record<string, 'added' | 'modified' | 'deleted'>;
      ignoredPaths: string[];
      ghosts: Record<string, Array<[string, 'file' | 'folder']>>;
      otherFiles: Record<string, string[]>;
      stats: {
        primary: string[];
        warn: string[];
        diff: string[];
        error: string[];
        deletedPaths: string[];
        otherBranches: string[];
      };
    }>(
      'GET',
      `/git/explorer-state?root=${encodeURIComponent(root)}&scope=${encodeURIComponent(JSON.stringify(scope))}&active=${active ? 1 : 0}`,
    ),
  changedInOtherBranches: (root: string) =>
    codeHttp.send<GitChangedInOtherBranchesResult>(
      'GET',
      `/git/changed-in-other-branches?root=${encodeURIComponent(root)}`,
    ),
  remoteDiff: (root: string, remoteHash: string) =>
    codeHttp.send<GitRemoteDiffResult>(
      'GET',
      `/git/remote-diff?root=${encodeURIComponent(root)}&remoteHash=${encodeURIComponent(remoteHash)}`,
    ),
  diffVsDefault: (root: string) =>
    codeHttp.send<{ files: string[] | null }>(
      'GET',
      `/git/diff-vs-default?root=${encodeURIComponent(root)}`,
    ),
  defaultBranch: (root: string) =>
    codeHttp.send<{ name: string }>('GET', `/git/default-branch?root=${encodeURIComponent(root)}`),
  fetch: (root: string) =>
    codeHttp.send<{ ok?: boolean; output?: string; error?: string }>('POST', '/git/fetch', {
      root,
    }),
  fileDiffVsRemote: (root: string, filePath: string) =>
    codeHttp.send<{ diff?: string; remoteRef?: string; error?: string }>(
      'GET',
      `/git/file-diff-vs-remote?root=${encodeURIComponent(root)}&filePath=${encodeURIComponent(filePath)}`,
    ),
  commitPushFiles: (root: string, files: string[], message: string) =>
    codeHttp.send<{ ok?: boolean; committed?: boolean; error?: string }>(
      'POST',
      '/git/commit-push-files',
      {
        root,
        files,
        message,
      },
    ),
  push: (root: string) =>
    codeHttp.send<{ ok?: boolean; error?: string }>('POST', '/git/push', { root }),
  publishBranch: (root: string) =>
    codeHttp.send<{ ok?: boolean; error?: string }>('POST', '/git/publish-branch', { root }),
  stagedDiff: (root: string) =>
    codeHttp.send<{ diff?: string; error?: string }>(
      'GET',
      `/git/staged-diff?root=${encodeURIComponent(root)}`,
    ),
  unpushed: (root: string) =>
    codeHttp.send<{ hashes?: string[]; error?: string }>(
      'GET',
      `/git/unpushed?root=${encodeURIComponent(root)}`,
    ),
  checkout: (root: string, branch: string) =>
    codeHttp.send<{ ok?: boolean; error?: string }>('POST', '/git/checkout', { root, branch }),
  commit: (root: string, message: string) =>
    codeHttp.send<{ success?: boolean; output?: string; error?: string }>('POST', '/git/commit', {
      root,
      message,
    }),
  stage: (root: string, files: string[]) =>
    codeHttp.send<{ success?: boolean; error?: string }>('POST', '/git/stage', { root, files }),
  scopeTransfer: (root: string, targetRoot: string, files: string[]) =>
    codeHttp.send<{ transferred?: number; conflicts?: string[]; error?: string }>(
      'POST',
      '/git/scope-transfer',
      {
        root,
        targetRoot,
        files,
      },
    ),
  discard: (root: string, files: string[], opts?: { staged?: boolean; untracked?: boolean }) =>
    codeHttp.send<{ success?: boolean; error?: string }>('POST', '/git/discard', {
      root,
      files,
      ...opts,
    }),
  stageAll: (root: string) =>
    codeHttp.send<{ success?: boolean; error?: string }>('POST', '/git/stage-all', { root }),
  unstage: (root: string, files: string[]) =>
    codeHttp.send<{ success?: boolean; error?: string }>('POST', '/git/unstage', { root, files }),
  unstageAll: (root: string) =>
    codeHttp.send<{ success?: boolean; error?: string }>('POST', '/git/unstage-all', { root }),
  pruneOrphanBranches: (root: string) =>
    codeHttp.send<{ pruned?: string[]; skipped?: string; error?: string }>(
      'POST',
      '/git/prune-orphan-branches',
      { root },
    ),
  clone: (url: string, dest: string, branch?: string) =>
    codeHttp.send<{ ok: boolean }>('POST', '/git/clone', { url, dest, branch }),
  protectStatus: (root: string) =>
    codeHttp.send<{ protected?: boolean; conflict?: boolean; error?: string }>(
      'GET',
      `/git/protect-status?root=${encodeURIComponent(root)}`,
    ),
  protectEnable: (root: string) =>
    codeHttp.send<{ ok?: boolean; error?: string }>('POST', '/git/protect-enable', { root }),
  protectDisable: (root: string) =>
    codeHttp.send<{ ok?: boolean; error?: string }>('POST', '/git/protect-disable', { root }),
  checkReady: (root: string) =>
    codeHttp.send<{ hasGit: boolean; hasStaged: boolean; reason?: string }>(
      'GET',
      `/git/check-ready?root=${encodeURIComponent(root)}`,
    ),
  log: (root: string, limit?: number, ref?: string) => {
    const q = new URLSearchParams({ root });
    if (limit) q.set('limit', String(limit));
    if (ref) q.set('ref', ref);
    return codeHttp.send<GitLogResult>('GET', `/git/log?${q.toString()}`);
  },
  branches: (root: string) =>
    codeHttp.send<
      {
        branches: string[];
        worktreePaths: Record<string, string>;
        goneBranches?: string[];
      } & GitErr
    >('GET', `/git/branches?root=${encodeURIComponent(root)}`),
  tags: (root: string) =>
    codeHttp.send<{ tags: string[] } & GitErr>('GET', `/git/tags?root=${encodeURIComponent(root)}`),
  resolveRef: (root: string, ref: string) =>
    codeHttp.send<{ hash: string } & GitErr>(
      'GET',
      `/git/resolve-ref?root=${encodeURIComponent(root)}&ref=${encodeURIComponent(ref)}`,
    ),
  isRepo: (root: string) =>
    codeHttp.send<boolean>('GET', `/git/is-repo?root=${encodeURIComponent(root)}`),
  repoIdentity: (root: string) =>
    codeHttp.send<{ commonDir: string; remoteUrl: string; branch: string } | null>(
      'GET',
      `/git/repo-identity?root=${encodeURIComponent(root)}`,
    ),
  commitDiff: (root: string, hash: string) =>
    codeHttp.send<{ diff: string } & GitErr>(
      'GET',
      `/git/commit-diff?root=${encodeURIComponent(root)}&hash=${encodeURIComponent(hash)}`,
    ),
  localDiff: (root: string, branch: string, branchRoot?: string) =>
    codeHttp.send<{ diff: string } & GitErr>(
      'GET',
      `/git/local-diff?root=${encodeURIComponent(root)}&branch=${encodeURIComponent(branch)}${
        branchRoot ? `&branchRoot=${encodeURIComponent(branchRoot)}` : ''
      }`,
    ),
  commitBody: (root: string, hash: string) =>
    codeHttp.send<{ message: string } & GitErr>(
      'GET',
      `/git/commit-body?root=${encodeURIComponent(root)}&hash=${encodeURIComponent(hash)}`,
    ),
  commitFiles: (root: string, hash: string) =>
    codeHttp.send<
      {
        files: Array<{
          added: number;
          deleted: number;
          path: string;
          status: 'added' | 'modified' | 'deleted';
        }>;
      } & GitErr
    >('GET', `/git/commit-files?root=${encodeURIComponent(root)}&hash=${encodeURIComponent(hash)}`),
  commitFileContent: (root: string, hash: string, filePath: string) =>
    codeHttp.send<{ content: string; truncated: boolean } & GitErr>(
      'GET',
      `/git/commit-file-content?root=${encodeURIComponent(root)}&hash=${encodeURIComponent(hash)}&filePath=${encodeURIComponent(filePath)}`,
    ),
  exportCommit: (root: string, hash: string, paths: string[], dest: string) =>
    codeHttp.send<{ ok?: boolean; count?: number; error?: string }>('POST', '/git/export-commit', {
      root,
      hash,
      paths,
      dest,
    }),
  commitTree: (root: string, hash: string) =>
    codeHttp.send<{ paths: string[] } & GitErr>(
      'GET',
      `/git/commit-tree?root=${encodeURIComponent(root)}&hash=${encodeURIComponent(hash)}`,
    ),
  remoteUrl: (root: string) =>
    codeHttp.send<{ url: string } & GitErr>(
      'GET',
      `/git/remote-url?root=${encodeURIComponent(root)}`,
    ),
  localChanges: (root: string, clones?: Record<string, string>) =>
    codeHttp.send<{ branches: Array<{ name: string; files: any[] }> } & GitErr>(
      'GET',
      `/git/local-changes?root=${encodeURIComponent(root)}${
        clones && Object.keys(clones).length
          ? `&clones=${encodeURIComponent(JSON.stringify(clones))}`
          : ''
      }`,
    ),
  fileDiff: (root: string, filePath: string) =>
    codeHttp.send<{ output: string } & GitErr>(
      'GET',
      `/git/file-diff?root=${encodeURIComponent(root)}&filePath=${encodeURIComponent(filePath)}`,
    ),
  languageStats: (root: string) =>
    codeHttp.send<Array<{ id: string; name: string; percentage: number }>>(
      'GET',
      `/git/language-stats?root=${encodeURIComponent(root)}`,
    ),
  repoInfo: (root: string) =>
    codeHttp.send<{
      repoUrl: string;
      author: string;
      contributors: Array<{ username: string }>;
      branches: Array<{
        name: string;
        lastCommitDate: number;
        commitCount: number;
        isCurrent: boolean;
      }>;
    } | null>('GET', `/git/repo-info?root=${encodeURIComponent(root)}`),
  remoteBranchExists: (root: string, branch: string) =>
    codeHttp.send<{ exists: boolean }>(
      'GET',
      `/git/remote-branch-exists?root=${encodeURIComponent(root)}&branch=${encodeURIComponent(branch)}`,
    ),
  deleteBranch: (root: string, branch: string, deleteRemote?: boolean, branchPath?: string) =>
    codeHttp.send<{ branch?: string; remoteError?: string } & GitErr>(
      'POST',
      '/git/delete-branch',
      {
        root,
        branch,
        deleteRemote,
        branchPath,
      },
    ),
  deleteRemoteBranch: (root: string, remoteRef: string) =>
    codeHttp.send<{ branch?: string } & GitErr>('POST', '/git/delete-remote-branch', {
      root,
      remoteRef,
    }),
  branchSyncPreview: (root: string, sourceRef: string) =>
    codeHttp.send<{ files?: GitSyncFile[]; srcWt?: string } & GitErr>(
      'GET',
      `/git/branch-sync-preview?root=${encodeURIComponent(root)}&sourceRef=${encodeURIComponent(sourceRef)}`,
    ),
  unpushedFiles: (root: string, branch: string) =>
    codeHttp.send<{ files?: string[] } & GitErr>(
      'GET',
      `/git/unpushed-files?root=${encodeURIComponent(root)}&branch=${encodeURIComponent(branch)}`,
    ),
  branchSyncFileDiff: (root: string, sourceRef: string, filePath: string) =>
    codeHttp.send<{ diff?: string } & GitErr>(
      'GET',
      `/git/branch-sync-file-diff?root=${encodeURIComponent(root)}&sourceRef=${encodeURIComponent(sourceRef)}&filePath=${encodeURIComponent(filePath)}`,
    ),
  worktreeFileDiff: (targetPath: string, sourcePath: string, filePath: string) =>
    codeHttp.send<{ diff?: string } & GitErr>(
      'GET',
      `/git/worktree-file-diff?targetPath=${encodeURIComponent(targetPath)}&sourcePath=${encodeURIComponent(sourcePath)}&filePath=${encodeURIComponent(filePath)}`,
    ),
  branchSyncApply: (root: string, sourceRef: string, paths: string[]) =>
    codeHttp.send<{ applied?: number } & GitErr>('POST', '/git/branch-sync-apply', {
      root,
      sourceRef,
      paths,
    }),
  worktreePreview: async (
    root: string,
    onProgress?: (progress: GitWorktreePreviewProgress) => void,
    signal?: AbortSignal,
  ): Promise<GitWorktreePreview> => {
    const holder: { meta?: GitWorktreePreview } = {};
    try {
      return await codeHttp.stream<GitWorktreePreview>(
        '/git/worktree-preview',
        { root, withSizes: true },
        (p: GitWorktreePreviewProgress & Partial<GitWorktreePreview>) => {
          if (p.ignoredPaths) {
            holder.meta = {
              ignoredPaths: p.ignoredPaths,
              hasGitignore: !!p.hasGitignore,
              changedFiles: p.changedFiles ?? 0,
            };
          }
          onProgress?.(p);
        },
        signal,
      );
    } catch (e) {
      if (signal?.aborted && holder.meta) return { ...holder.meta, cancelled: true };
      throw e;
    }
  },
  createBranch: (
    root: string,
    input: GitCreateBranchInput,
    onProgress?: (progress: GitCreateBranchProgress) => void,
  ) => codeHttp.stream<GitCreateBranchResult>('/git/create-branch', { root, ...input }, onProgress),
};

// ─── pr ────────────────────────────────────────────────────────────────────

const prApi = {
  status: (root: string) =>
    codeHttp.send<Record<string, any>>('GET', `/pr/status?root=${encodeURIComponent(root)}`),
  loginToken: (root: string, token: string) =>
    codeHttp.send<{ ok?: boolean; error?: string }>('POST', '/pr/login-token', { root, token }),
  loginWeb: (root: string) =>
    codeHttp.send<{ code?: string; url?: string; error?: string }>('POST', '/pr/login-web', {
      root,
    }),
  cancelLoginWeb: () => codeHttp.send<{ ok: boolean }>('POST', '/pr/login-web/cancel', {}),
  list: (root: string, state: string, limit: number) =>
    codeHttp.send<{ prs?: any[]; error?: string }>(
      'GET',
      `/pr/list?root=${encodeURIComponent(root)}&state=${encodeURIComponent(state)}&limit=${limit}`,
    ),
  view: (root: string, number: number) =>
    codeHttp.send<{ pr?: any; error?: string }>(
      'GET',
      `/pr/${number}?root=${encodeURIComponent(root)}`,
    ),
  diff: (root: string, number: number) =>
    codeHttp.send<{ diff?: string; error?: string }>(
      'GET',
      `/pr/${number}/diff?root=${encodeURIComponent(root)}`,
    ),
  create: (
    root: string,
    input: {
      title: string;
      body?: string;
      base?: string;
      head?: string;
      draft?: boolean;
      push?: boolean;
    },
  ) =>
    codeHttp.send<{ ok?: boolean; url?: string; error?: string }>('POST', '/pr', {
      root,
      ...input,
    }),
  action: (root: string, number: number, verb: string, args: unknown[]) => {
    const bodies: Record<string, (a: unknown[]) => object> = {
      merge: ([method, deleteBranch]) => ({ method, deleteBranch }),
      close: ([comment]) => ({ comment }),
      comment: ([body]) => ({ body }),
      review: ([action, body]) => ({ action, body }),
    };
    return codeHttp.send<{ ok?: boolean; output?: string; error?: string }>(
      'POST',
      `/pr/${number}/${verb}`,
      {
        root,
        ...(bodies[verb]?.(args) ?? {}),
      },
    );
  },
};

// ─── scopes ────────────────────────────────────────────────────────────────

const scopesApi = {
  list: (worktreeId: string) =>
    codeHttp.send<Array<{ id: string; worktreeId: string; path: string; createdAt: string }>>(
      'GET',
      `/worktrees/${worktreeId}/scopes`,
    ),
  set: (worktreeId: string, paths: string[]) =>
    codeHttp.send<Array<{ id: string; worktreeId: string; path: string; createdAt: string }>>(
      'PUT',
      `/worktrees/${worktreeId}/scopes`,
      { paths },
    ),
  get: (worktreeId: string, scopeId: string) =>
    codeHttp.send<{ id: string; worktreeId: string; path: string; createdAt: string }>(
      'GET',
      `/worktrees/${worktreeId}/scopes/${scopeId}`,
    ),
  remove: (worktreeId: string, scopeId: string) =>
    codeHttp.send<{ deleted: boolean }>('DELETE', `/worktrees/${worktreeId}/scopes/${scopeId}`),
};

// ─── search ────────────────────────────────────────────────────────────────

const searchApi = {
  stream: async (
    searchId: string,
    projectPath: string,
    query: string,
    options: {
      caseSensitive?: boolean;
      wholeWord?: boolean;
      isRegex?: boolean;
      includePattern?: string;
      excludePattern?: string;
    },
    onChunk: (
      results: Array<{
        file: string;
        matches: Array<{ lineNumber: number; lineContent: string; column: number }>;
      }>,
    ) => void,
    onDone: (result: {
      totalMatches: number;
      totalFiles: number;
      truncated: boolean;
      error?: string;
    }) => void,
  ): Promise<void> => {
    const params = new URLSearchParams({
      searchId,
      projectPath,
      query,
      caseSensitive: String(options.caseSensitive ?? false),
      wholeWord: String(options.wholeWord ?? false),
      isRegex: String(options.isRegex ?? false),
    });
    if (options.includePattern) params.set('includePattern', options.includePattern);
    if (options.excludePattern) params.set('excludePattern', options.excludePattern);

    const url = `${await getCodeServiceUrl()}/api/v1/search/stream?${params.toString()}`;
    const eventSource = new EventSource(url);

    eventSource.addEventListener('chunk', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.searchId === searchId && data.results) {
          onChunk(data.results);
        }
      } catch (err) {
        console.error('[codeApi.search.stream] Failed to parse chunk:', err);
      }
    });

    eventSource.addEventListener('done', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.searchId === searchId) {
          onDone({
            totalMatches: data.totalMatches ?? 0,
            totalFiles: data.totalFiles ?? 0,
            truncated: data.truncated ?? false,
            error: data.error,
          });
        }
      } catch (err) {
        console.error('[codeApi.search.stream] Failed to parse done:', err);
      }
      eventSource.close();
    });

    eventSource.onerror = () => {
      eventSource.close();
      onDone({ totalMatches: 0, totalFiles: 0, truncated: false, error: 'Connection lost' });
    };
  },

  cancel: (searchId: string) =>
    codeHttp.send<{ cancelled: boolean }>('POST', '/search/cancel', { searchId }),
};

// ─── codeApi ───────────────────────────────────────────────────────────────

export const codeApi = {
  health: async (): Promise<boolean> => {
    try {
      const res = await fetch(`${await getCodeServiceUrl()}/health`);
      return res.ok;
    } catch {
      return false;
    }
  },
  projects: projectsApi,
  sessions: sessionsApi,
  worktrees: worktreesApi,
  tasks: tasksApi,
  workflows: workflowsApi,
  fs: fsApi,
  git: gitApi,
  pr: prApi,
  scopes: scopesApi,
  search: searchApi,
};
