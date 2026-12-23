/**
 * ------------------------------------------------------------------
 * IPC Git Handlers
 * ------------------------------------------------------------------
 * Giao diện IPC cho việc quản lý repository Git cục bộ. Bao bọc trực tiếp
 * Git CLI thông qua child_process để quét repo, xem trạng thái,
 * staging, unstaging và discard changes.
 *
 * Channels:
 * - scanGitRepos         : Quét các repo Git
 * - git:status           : Lấy trạng thái working tree, diff stats và unpushed commits
 * - git:check-ready      : Kiểm tra repo đã sẵn sàng
 * - git:stage            : Thêm các file đã chọn vào staging area
 * - git:unstage          : Bỏ staging cho các file đã chọn
 * - git:discard          : Khôi phục file về trạng thái HEAD (bỏ thay đổi)
 *
 * Functions:
 * - setupGitHandlers() : Entry point đăng ký toàn bộ IPC handler nhóm 'git:'
 *
 * Utils:
 * - runGit()           : Low-level wrapper để spawn git process và capture output safely
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Electron ──
import { ipcMain } from 'electron';

// ── Node.js ──
import { execFile } from 'child_process';
import { promises as fs } from 'fs';

import { dirname, join, resolve } from 'path';

// ── Internal ──

import { logger } from '../../utils/logger';

// ─── Functions ──────────────────────────────────────────────────────────
/** Run a git command via execFile (no shell) and resolve with stdout/stderr. */
function runGit(
  args: string[],
  cwd: string,
  timeoutMs?: number,
): Promise<{ stdout: string; stderr: string; error?: any }> {
  const ceiling = dirname(resolve(cwd));
  return new Promise((resolve) => {
    execFile(
      'git',
      ['-c', 'core.quotepath=false', ...args],
      {
        cwd,
        maxBuffer: 10 * 1024 * 1024,
        timeout: timeoutMs,
        env: { ...process.env, GIT_CEILING_DIRECTORIES: ceiling, GIT_TERMINAL_PROMPT: '0' },
      },
      (err: any, stdout: string, stderr: string) => {
        if (err) resolve({ stdout: '', stderr, error: err });
        else resolve({ stdout, stderr });
      },
    );
  });
}

// ASSUMED: workaround an toàn nếu path vẫn đến dưới dạng C-quoted của git ("...\341\273...")
function decodeQuotedGitPath(p: string): string {
  if (p.length < 2 || !p.startsWith('"') || !p.endsWith('"')) return p;
  const body = p.slice(1, -1);
  const bytes: number[] = [];
  for (let i = 0; i < body.length; i++) {
    if (body[i] !== '\\') {
      bytes.push(...Buffer.from(body[i]));
      continue;
    }
    i++;
    const oct = /^[0-7]{1,3}/.exec(body.slice(i))?.[0];
    if (oct) {
      bytes.push(parseInt(oct, 8));
      i += oct.length - 1;
    } else {
      bytes.push(...Buffer.from(body[i] === 'n' ? '\n' : body[i] === 't' ? '\t' : body[i]));
    }
  }
  return Buffer.from(bytes).toString('utf8');
}

const SCAN_MAX_DEPTH = 4;
const SCAN_SKIP_DIRS = new Set(['node_modules', 'dist', 'out', 'build', 'venv', '__pycache__']);

/** Quét đệ quy (tối đa 4 cấp) các thư mục chứa .git và thu thập trạng thái từng repo. */
async function scanGitRepos(root: string) {
  const found: string[] = [];
  const walk = async (dir: string, depth: number): Promise<void> => {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    if (entries.some((e) => e.name === '.git')) found.push(dir);
    if (depth >= SCAN_MAX_DEPTH) return;
    for (const e of entries) {
      if (!e.isDirectory() || e.name.startsWith('.') || SCAN_SKIP_DIRS.has(e.name)) continue;
      await walk(join(dir, e.name), depth + 1);
    }
  };
  await walk(root, 0);

  const sumNumstat = (out: string) => {
    let added = 0;
    let deleted = 0;
    for (const line of out.split('\n')) {
      const p = line.split('\t');
      if (p.length >= 3) {
        added += parseInt(p[0], 10) || 0;
        deleted += parseInt(p[1], 10) || 0;
      }
    }
    return { added, deleted };
  };

  return Promise.all(
    found.map(async (dir) => {
      const [status, diff, cached, unpushed, branch] = await Promise.all([
        runGit(['status', '--porcelain', '--untracked-files=all'], dir),
        runGit(['diff', '--numstat'], dir),
        runGit(['diff', '--cached', '--numstat'], dir),
        runGit(['log', '@{u}..HEAD', '--oneline'], dir),
        runGit(['rev-parse', '--abbrev-ref', 'HEAD'], dir),
      ]);
      let staged = 0;
      let unstaged = 0;
      let untracked = 0;
      for (const line of status.stdout.split('\n')) {
        if (line.length < 3) continue;
        if (line.startsWith('??')) {
          untracked++;
          continue;
        }
        if (line[0] !== ' ') staged++;
        if (line[1] !== ' ') unstaged++;
      }
      const a = sumNumstat(diff.stdout);
      const b = sumNumstat(cached.stdout);
      return {
        relPath: dir === root ? '.' : dir.slice(root.length + 1).replace(/\\/g, '/'),
        absPath: dir,
        branch: branch.error ? '' : branch.stdout.trim(),
        staged,
        unstaged,
        untracked,
        added: a.added + b.added,
        deleted: a.deleted + b.deleted,
        unpushed: unpushed.error ? 0 : unpushed.stdout.split('\n').filter((l) => l.trim()).length,
      };
    }),
  );
}

export function setupGitHandlers(): void {
  // ── Scan git repos trong workspace ──
  ipcMain.handle('scanGitRepos', async (_event, payload?: { rootPath?: string }) => {
    const root = payload?.rootPath || process.cwd();
    try {
      const repos = await scanGitRepos(root);
      return { repos };
    } catch (e: any) {
      logger.error('[scanGitRepos] Error:', e);
      return { repos: [], error: e.message || String(e) };
    }
  });

  // ── Status ──
  ipcMain.handle('git:status', async (_event, projectPath?: string) => {
    try {
      const cwd = projectPath || process.cwd();

      const [
        statusResult,
        diffResult,
        diffCachedResult,
        unpushedResult,
        branchResult,
        committedFilesResult,
      ] = await Promise.all([
        runGit(['status', '--porcelain', '--untracked-files=all'], cwd),
        runGit(['diff', '--numstat'], cwd),
        runGit(['diff', '--cached', '--numstat'], cwd),
        runGit(['log', 'origin/HEAD..HEAD', '--oneline'], cwd),
        runGit(['rev-parse', '--abbrev-ref', 'HEAD'], cwd),
        runGit(['diff', '--name-only', 'origin/HEAD..HEAD'], cwd),
      ]);

      if (statusResult.error) {
        if (statusResult.error.code === 'ENOENT') {
          return { error: 'Git is not installed or not in PATH.' };
        }
        return { error: statusResult.stderr || statusResult.error.message || 'Git status failed' };
      }

      const diffStats: Record<string, { added: number; deleted: number }> = {};
      const parseDiff = (output: string) => {
        output
          .split('\n')
          .filter((l) => l.trim())
          .forEach((line) => {
            const parts = line.split('\t');
            if (parts.length >= 3) {
              const fp = parts.slice(2).join('\t').trim();
              if (fp)
                diffStats[fp] = {
                  added: parseInt(parts[0], 10) || 0,
                  deleted: parseInt(parts[1], 10) || 0,
                };
            }
          });
      };
      parseDiff(diffResult.stdout);
      parseDiff(diffCachedResult.stdout);

      const unpushedCommits = unpushedResult.stdout
        .split('\n')
        .filter((l: string) => l.trim().length > 0);
      const branch = branchResult.stdout?.trim() || '';
      const committedFiles = committedFilesResult.error
        ? []
        : committedFilesResult.stdout.split('\n').filter((l: string) => l.trim().length > 0);

      return { output: statusResult.stdout, diffStats, unpushedCommits, committedFiles, branch };
    } catch (e: any) {
      logger.error('[git:status] Error:', e);
      return { error: e.message || String(e) };
    }
  });

  // ── Stage ──
  ipcMain.handle('git:stage', async (_event, projectPath: string, files: string[]) => {
    try {
      const cwd = projectPath || process.cwd();
      if (!files || files.length === 0) return { success: true };
      const paths = files.map(decodeQuotedGitPath);
      const result = await runGit(['add', '--', ...paths], cwd);
      if (result.error) {
        console.error('[git:stage:main] failed', result.stderr);
        return { error: result.stderr || result.error.message };
      }
      return { success: true };
    } catch (e: any) {
      logger.error('[git:stage] Error:', e);
      return { error: e.message || String(e) };
    }
  });

  // ── Protect default branch (pre-commit / pre-push hooks) ──
  const PROTECT_MARKER = '# phantoma-protect-default-branch';
  const PRE_COMMIT_HOOK = `#!/bin/sh
${PROTECT_MARKER}
branch=$(git symbolic-ref --short HEAD 2>/dev/null)
default=$(git symbolic-ref --short refs/remotes/origin/HEAD 2>/dev/null | sed 's#^origin/##')
[ -z "$default" ] && default=$(git config --get init.defaultBranch)
if [ -n "$branch" ] && [ "$branch" = "$default" ]; then
  echo "Phantoma: committing directly to '$default' is blocked. Create a feature branch, commit there and open a pull request." >&2
  exit 1
fi
exit 0
`;
  const PRE_PUSH_HOOK = `#!/bin/sh
${PROTECT_MARKER}
default=$(git symbolic-ref --short refs/remotes/origin/HEAD 2>/dev/null | sed 's#^origin/##')
[ -z "$default" ] && default=$(git config --get init.defaultBranch)
[ -z "$default" ] && exit 0
while read local_ref local_sha remote_ref remote_sha; do
  if [ "$remote_ref" = "refs/heads/$default" ]; then
    echo "Phantoma: pushing directly to '$default' is blocked. Push a feature branch and open a pull request." >&2
    exit 1
  fi
done
exit 0
`;
  const PROTECT_HOOKS: Record<string, string> = {
    'pre-commit': PRE_COMMIT_HOOK,
    'pre-push': PRE_PUSH_HOOK,
  };

  const resolveHooksDir = async (cwd: string): Promise<string> => {
    const out = await runGit(['rev-parse', '--git-path', 'hooks'], cwd);
    return out.error ? '' : resolve(cwd, out.stdout.trim());
  };

  const readHook = async (file: string): Promise<string | null> => {
    try {
      return await fs.readFile(file, 'utf8');
    } catch {
      return null;
    }
  };

  // ── Check Ready (workspace có .git + có staged chưa) ──
  ipcMain.handle('git:check-ready', async (_event, projectPath: string) => {
    try {
      const cwd = projectPath || process.cwd();
      const inside = await runGit(['rev-parse', '--is-inside-work-tree'], cwd);
      const hasGit = !inside.error && inside.stdout.trim() === 'true';
      if (!hasGit) {
        return { hasGit: false, hasStaged: false, reason: 'Workspace is not a git repository' };
      }
      const staged = await runGit(['diff', '--cached', '--name-only'], cwd);
      const hasStaged = !staged.error && staged.stdout.trim().length > 0;
      return {
        hasGit: true,
        hasStaged,
        reason: hasStaged ? undefined : 'No staged changes. Run git add first.',
      };
    } catch (e: any) {
      logger.error('[git:check-ready] Error:', e);
      return { hasGit: false, hasStaged: false, reason: e.message || String(e) };
    }
  });

  // ── Unstage ──
  ipcMain.handle('git:unstage', async (_event, projectPath: string, files: string[]) => {
    try {
      const cwd = projectPath || process.cwd();
      if (!files || files.length === 0) return { success: true };
      const result = await runGit(['restore', '--staged', '--', ...files], cwd);
      if (result.error) return { error: result.stderr || result.error.message };
      return { success: true };
    } catch (e: any) {
      logger.error('[git:unstage] Error:', e);
      return { error: e.message || String(e) };
    }
  });

  // ── Discard ──
  ipcMain.handle(
    'git:discard',
    async (
      _event,
      projectPath: string,
      files: string[],
      opts: { staged?: boolean; untracked?: boolean } = {},
    ) => {
      try {
        const cwd = projectPath || process.cwd();
        if (!files || files.length === 0) return { success: true };

        if (opts.staged) {
          // Bỏ staging + reset working tree
          const result = await runGit(['restore', '--staged', '--worktree', '--', ...files], cwd);
          if (result.error) return { error: result.stderr || result.error.message };
        } else if (opts.untracked) {
          // Xóa file untracked
          const result = await runGit(['clean', '-f', '-d', '--', ...files], cwd);
          if (result.error) return { error: result.stderr || result.error.message };
        } else {
          // Reset working tree về HEAD
          const result = await runGit(['restore', '--', ...files], cwd);
          if (result.error) return { error: result.stderr || result.error.message };
        }
        return { success: true };
      } catch (e: any) {
        logger.error('[git:discard] Error:', e);
        return { error: e.message || String(e) };
      }
    },
  );

  const LANGUAGE_BY_EXT = new Map<string, string>(
    Object.entries({
      ts: 'TypeScript',
      tsx: 'TypeScript',
      js: 'JavaScript',
      jsx: 'JavaScript',
      mjs: 'JavaScript',
      cjs: 'JavaScript',
      html: 'HTML',
      htm: 'HTML',
      css: 'CSS',
      scss: 'SCSS',
      vue: 'Vue',
      py: 'Python',
      go: 'Go',
      rs: 'Rust',
      java: 'Java',
      rb: 'Ruby',
      php: 'PHP',
      cs: 'C#',
      cpp: 'C++',
      c: 'C',
      swift: 'Swift',
      kt: 'Kotlin',
      sh: 'Shell',
    }),
  );
  const IGNORED_LANGUAGE_PATH = /(^|\/)(node_modules|dist|build|out|monaco|vendor)\//;
}
