import path from 'path';
import { safeRef, type GitDeps, type GitResult } from './git-helpers';

type Deps = Pick<GitDeps, 'git' | 'branches' | 'fileSystem' | 'tree'>;

export interface WorktreePreviewProgress {
  done: number;
  total: number;
  scanned: number;
  label: string;
  ignoredPaths?: string[];
  hasGitignore?: boolean;
  changedFiles?: number;
}

export interface WorktreePreviewOptions {
  withSizes: boolean;
  signal?: AbortSignal;
  onProgress?: (progress: WorktreePreviewProgress) => void;
}

export interface CreateBranchProgress {
  step: 'worktree' | 'local' | 'copy';
  current?: number;
  total?: number;
  bytesDone?: number;
  bytesTotal?: number;
  label?: string;
}

export interface CreateBranchInput {
  newBranch: string;
  sourceBranch: string;
  mode: 'latest-commit' | 'local' | 'commit';
  copyPaths: string[];
  targetDir?: string;
  useExisting: boolean;
  commitSha?: string;
}

export type CreateBranchResult = { error: string } | { branch: string; path: string; warning?: string };

interface CopyPlan {
  dirs: string[];
  files: { from: string; to: string; size: number; root: string }[];
  links: { from: string; to: string }[];
  bytes: number;
  onTick?: () => void;
}

const THROTTLE_MS = 100;
const COPY_WORKERS = 16;
const REMOTE_TIMEOUT_MS = 30000;

const inside = (base: string, target: string): boolean => {
  const rel = path.relative(base, target);
  return rel !== '' && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
};

export const createGitWorktreeService = ({ git, branches, fileSystem, tree }: Deps) => {
  const message = (res: GitResult): string => res.stderr || res.error?.message || 'git command failed';

  const planCopy = async (from: string, to: string, plan: CopyPlan, root: string): Promise<void> => {
    const st = await tree.lstat(from);
    if (!st) return;
    if (st.isDirectory()) {
      plan.dirs.push(to);
      const names = await tree.readdir(from);
      await Promise.all(names.map((n) => planCopy(path.join(from, n), path.join(to, n), plan, root)));
    } else if (st.isSymbolicLink()) {
      plan.links.push({ from, to });
    } else if (st.isFile()) {
      plan.files.push({ from, to, size: st.size, root });
      plan.bytes += st.size;
      plan.onTick?.();
    }
  };

  const runCopyPlan = async (
    plan: CopyPlan,
    onProgress: (p: { current: number; total: number; bytesDone: number; bytesTotal: number; label: string }) => void,
  ): Promise<void> => {
    for (const dir of plan.dirs) await fileSystem.mkdirp(dir);
    let bytesDone = 0;
    let filesDone = 0;
    let next = 0;
    let failure: unknown = null;
    let lastReport = 0;
    const emit = (label: string, force = false) => {
      const now = Date.now();
      if (!force && now - lastReport < THROTTLE_MS) return;
      lastReport = now;
      onProgress({ current: filesDone, total: plan.files.length, bytesDone, bytesTotal: plan.bytes, label });
    };
    const worker = async () => {
      while (!failure && next < plan.files.length) {
        const f = plan.files[next++];
        try {
          await tree.copyFileClone(f.from, f.to);
        } catch (e) {
          failure = e;
          return;
        }
        bytesDone += f.size;
        filesDone++;
        emit(f.root);
      }
    };
    await Promise.all(Array.from({ length: COPY_WORKERS }, worker));
    if (failure) throw failure;
    for (const l of plan.links) await tree.copySymlink(l.from, l.to);
    emit('', true);
  };

  return {
    preview: async (root: string, options: WorktreePreviewOptions) => {
      const cwd = path.resolve(root);
      const hasGitignore = await fileSystem.exists(path.join(cwd, '.gitignore'));
      const status = await git.run(['status', '--porcelain'], cwd);
      const changedFiles = status.error ? 0 : status.stdout.split('\n').filter((l) => l.trim()).length;
      if (!options.withSizes) return { ignoredPaths: [] as string[], hasGitignore, changedFiles };

      const ignored = await git.run(
        ['ls-files', '--others', '--ignored', '--exclude-standard', '--directory', '-z'],
        cwd,
      );
      const ignoredPaths = ignored.error ? [] : ignored.stdout.split('\0').filter((p) => p.length > 0);
      // ASSUMED: event progress đầu tiên mang kèm metadata để client vẫn dựng được kết quả khi người dùng hủy quét
      options.onProgress?.({
        done: 0,
        total: ignoredPaths.length,
        scanned: 0,
        label: '',
        ignoredPaths,
        hasGitignore,
        changedFiles,
      });
      const isCancelled = () => !!options.signal?.aborted;
      let scanned = 0;
      let doneCount = 0;
      let lastReport = 0;
      const report = (label: string, force = false) => {
        if (!options.onProgress) return;
        const now = Date.now();
        if (!force && now - lastReport < THROTTLE_MS) return;
        lastReport = now;
        options.onProgress({ done: doneCount, total: ignoredPaths.length, scanned, label });
      };
      const sizeOf = async (start: string, label: string): Promise<number> => {
        let total = 0;
        const stack = [start];
        while (stack.length) {
          if (isCancelled()) break;
          const cur = stack.pop() as string;
          scanned++;
          report(label);
          const st = await tree.lstat(cur);
          if (!st) continue;
          if (st.isDirectory()) {
            for (const e of await tree.readdir(cur)) stack.push(path.join(cur, e));
          } else {
            total += st.size;
          }
        }
        return total;
      };
      const sizes: Record<string, number> = {};
      await Promise.all(
        ignoredPaths.map(async (p) => {
          const abs = path.resolve(cwd, p);
          if (inside(cwd, abs)) {
            const size = await sizeOf(abs, p);
            if (!isCancelled()) sizes[p] = size;
          }
          doneCount++;
          report(p, true);
        }),
      );
      return {
        ignoredPaths,
        hasGitignore,
        changedFiles,
        ...(isCancelled() ? { cancelled: true } : { sizes }),
      };
    },

    createBranch: async (
      root: string,
      input: CreateBranchInput,
      onProgress?: (p: CreateBranchProgress) => void,
    ): Promise<CreateBranchResult> => {
      const cwd = path.resolve(root);
      const name = (input.newBranch || '').trim();
      const { sourceBranch, mode, useExisting, commitSha } = input;
      const report = (p: CreateBranchProgress) => onProgress?.(p);
      let rollback: (() => Promise<void>) | null = null;
      try {
        report({ step: 'worktree' });
        safeRef(name, 'branch');
        if (!useExisting) safeRef(sourceBranch || '', 'source branch');

        const isRepo = await git.run(['rev-parse', '--is-inside-work-tree'], cwd);
        if (isRepo.error) return { error: 'Project này chưa có git repository' };

        const formatCheck = await git.run(['check-ref-format', '--branch', name], cwd);
        if (formatCheck.error) return { error: `Tên branch không hợp lệ: ${name}` };

        const existing = await git.run(['show-ref', '--verify', '--quiet', `refs/heads/${name}`], cwd);
        let remoteRef: string | null = null;
        if (useExisting) {
          if (existing.error) {
            const remote = await git.run(['show-ref', '--verify', '--quiet', `refs/remotes/origin/${name}`], cwd);
            if (remote.error) return { error: `Branch "${name}" không tồn tại` };
            remoteRef = `origin/${name}`;
          }
        } else {
          if (!existing.error) return { error: `Branch "${name}" đã tồn tại` };
          const source = await git.run(
            [
              'show-ref',
              '--verify',
              '--quiet',
              `refs/${sourceBranch.startsWith('origin/') ? 'remotes' : 'heads'}/${sourceBranch}`,
            ],
            cwd,
          );
          if (source.error) return { error: `Branch nguồn "${sourceBranch}" không tồn tại` };
        }

        if (mode === 'commit') {
          const sha = (commitSha || '').trim();
          if (!/^[0-9a-f]{7,40}$/i.test(sha)) return { error: 'Commit không hợp lệ' };
          const verify = await git.run(['rev-parse', '--verify', '--quiet', `${sha}^{commit}`], cwd);
          if (verify.error) return { error: `Commit "${sha}" không tồn tại` };
        }

        if (mode === 'local') {
          const current = await git.run(['branch', '--show-current'], cwd);
          if (current.stdout.trim() !== sourceBranch) {
            return { error: 'Chế độ Local chỉ dùng được khi branch nguồn đang được checkout' };
          }
        }

        // ASSUMED: mặc định lưu cùng cấp với project (thư mục cha); '/' trong tên branch đổi thành '-' để không tạo thư mục lồng
        const baseDir = input.targetDir?.trim() ? path.resolve(input.targetDir.trim()) : path.dirname(cwd);
        const targetPath = path.join(baseDir, `${path.basename(cwd)}-${name.replace(/\//g, '-')}`);
        if (await tree.lstat(targetPath)) return { error: `Thư mục "${targetPath}" đã tồn tại` };
        // ASSUMED: cả 'Create branch' và 'Create project as remote branch' đều clone độc lập có .git riêng, origin trỏ về remote thật của project
        const cloneRemoteUrl = (await git.run(['config', '--get', 'remote.origin.url'], cwd)).stdout.trim();
        await fileSystem.mkdirp(baseDir);

        rollback = () => tree.withoutAsar(() => tree.removeTree(targetPath));

        const cloned = await git.run(['clone', '--no-checkout', '--', cwd, targetPath], baseDir);
        if (cloned.error) {
          await rollback();
          return { error: message(cloned) };
        }
        if (remoteRef || (!useExisting && sourceBranch.startsWith('origin/'))) {
          await git.run(['fetch', 'origin', '+refs/remotes/origin/*:refs/remotes/origin/*'], targetPath);
        }
        const startRef =
          mode === 'commit' && commitSha
            ? commitSha.trim()
            : sourceBranch.startsWith('origin/')
              ? sourceBranch
              : `origin/${sourceBranch}`;
        const checkout = await git.run(
          useExisting
            ? remoteRef
              ? ['checkout', '--track', '-b', name, remoteRef]
              : ['checkout', name]
            : ['checkout', '--no-track', '-b', name, startRef],
          targetPath,
        );
        if (checkout.error) {
          await rollback();
          return { error: message(checkout) };
        }
        if (cloneRemoteUrl) await git.run(['remote', 'set-url', 'origin', cloneRemoteUrl], targetPath);

        if (mode === 'local') {
          report({ step: 'local' });
          const patchFile = tree.tmpPath(`phantoma-${Date.now()}.patch`);
          const diff = await git.run(['diff', 'HEAD', '--binary', '--output', patchFile], cwd);
          if (!diff.error) {
            const stat = await fileSystem.stat(patchFile).catch(() => null);
            if (stat && stat.size > 0) {
              const apply = await git.run(['apply', '--whitespace=nowarn', patchFile], targetPath);
              if (apply.error) console.error('[git:create-branch-worktree] apply failed:', apply.stderr);
            }
            await fileSystem.remove(patchFile);
          }

          const untracked = await git.run(['ls-files', '--others', '--exclude-standard', '-z'], cwd);
          for (const file of untracked.stdout.split('\0').filter((f) => f.length > 0)) {
            const src = path.resolve(cwd, file);
            const dest = path.resolve(targetPath, file);
            if (!inside(cwd, src) || !inside(targetPath, dest)) continue;
            await fileSystem.mkdirp(path.dirname(dest));
            await fileSystem.copyFile(src, dest);
          }
        }

        if (input.copyPaths.length > 0) {
          report({ step: 'copy' });
          const plan: CopyPlan = { dirs: [], files: [], links: [], bytes: 0 };
          let lastTick = 0;
          plan.onTick = () => {
            const now = Date.now();
            if (now - lastTick < THROTTLE_MS) return;
            lastTick = now;
            report({ step: 'copy', current: plan.files.length, bytesTotal: plan.bytes });
          };
          await tree.withoutAsar(async () => {
            for (const raw of input.copyPaths) {
              const rel = raw.replace(/\/+$/, '');
              if (!rel || rel.startsWith('/') || rel.split('/').includes('..')) continue;
              const src = path.join(cwd, rel);
              const dest = path.join(targetPath, rel);
              if (!(await tree.lstat(src))) continue;
              if (await tree.lstat(dest)) continue;
              await fileSystem.mkdirp(path.dirname(dest));
              await planCopy(src, dest, plan, raw);
            }
            await runCopyPlan(plan, (p) => report({ step: 'copy', ...p }));
          });
        }

        let warning: string | undefined;
        if (!useExisting) {
          // ASSUMED: template commit message cố định; lỗi commit/push không rollback folder, chỉ trả về warning
          await git.run(['add', '-A'], targetPath);
          const staged = await git.run(['diff', '--cached', '--quiet'], targetPath);
          if (staged.error) {
            const commit = await git.run(
              ['commit', '-m', `chore: create branch ${name} from ${sourceBranch}`],
              targetPath,
            );
            if (commit.error) warning = message(commit);
          }
          if (!warning && cloneRemoteUrl) {
            const push = await git.run(['push', '-u', 'origin', name], targetPath);
            if (push.error) warning = message(push);
            else await git.run(['fetch', 'origin', `+refs/heads/${name}:refs/remotes/origin/${name}`], cwd);
          }
          if (warning) console.warn('[git:create-branch-worktree] commit/push failed:', warning);
        }

        return { branch: name, path: targetPath, warning };
      } catch (e: any) {
        console.error('[git:create-branch-worktree] Error:', e);
        await rollback?.().catch((re) => console.error('[git:create-branch-worktree] Rollback failed:', re));
        return { error: e?.message || String(e) };
      }
    },

    deleteBranch: async (
      root: string,
      input: { branch: string; deleteRemote?: boolean; branchPath?: string },
    ): Promise<{ error: string } | { branch: string; remoteError?: string }> => {
      try {
        const cwd = path.resolve(root);
        const name = (input.branch || '').trim();
        if (!name) return { error: 'Thiếu tên branch' };
        safeRef(name, 'branch');
        const folder = (input.branchPath || '').trim();

        const exists = await git.run(['show-ref', '--verify', '--quiet', `refs/heads/${name}`], cwd);
        const localExists = !exists.error;
        if (!localExists && !input.deleteRemote && !folder) return { error: `Branch "${name}" không tồn tại` };

        const current = await git.run(['branch', '--show-current'], cwd);
        if (current.stdout.trim() === name) return { error: `Không thể xóa branch "${name}" đang được checkout` };

        const { name: defaultBranch } = await branches.resolveDefaultBranch(cwd);
        if (name === defaultBranch) return { error: `Không thể xóa branch mặc định "${name}"` };

        const list = await git.run(['worktree', 'list', '--porcelain'], cwd);
        for (const block of list.stdout.split(/\n\s*\n/).slice(1)) {
          const rows = block.split('\n').map((l) => l.trim());
          if (!rows.includes(`branch refs/heads/${name}`)) continue;
          const wtLine = rows.find((l) => l.startsWith('worktree '));
          if (!wtLine) continue;
          const remove = await git.run(['worktree', 'remove', '--force', wtLine.slice(9)], cwd);
          if (remove.error) return { error: message(remove) };
        }

        if (folder) {
          const target = path.resolve(folder);
          if (target === cwd || cwd.startsWith(`${target}${path.sep}`) || target === path.dirname(target)) {
            return { error: `Từ chối xóa thư mục không an toàn: ${target}` };
          }
          try {
            await tree.withoutAsar(() => tree.removeTree(target));
          } catch (e: any) {
            return { error: `Không xóa được thư mục ${target}: ${e?.message || String(e)}` };
          }
        }

        if (localExists) {
          const del = await git.run(['branch', '-D', name], cwd);
          if (del.error) return { error: message(del) };
        }

        await git.run(['worktree', 'prune'], cwd);

        let remoteError: string | undefined;
        if (input.deleteRemote) {
          const pushed = await git.run(['push', 'origin', '--delete', name], cwd, REMOTE_TIMEOUT_MS);
          if (pushed.error && !/remote ref does not exist/i.test(pushed.stderr || '')) {
            remoteError = message(pushed);
          }
        }
        return { branch: name, remoteError };
      } catch (e: any) {
        console.error('[git:delete-branch] Error:', e);
        return { error: e?.message || String(e) };
      }
    },

    deleteRemoteBranch: async (
      root: string,
      remoteRef: string,
    ): Promise<{ error: string } | { branch: string }> => {
      try {
        const cwd = path.resolve(root);
        const ref = (remoteRef || '').trim();
        const slash = ref.indexOf('/');
        if (slash <= 0) return { error: 'Tên remote branch không hợp lệ' };
        const remote = ref.slice(0, slash);
        const name = ref.slice(slash + 1);
        if (!name || name === 'HEAD') return { error: 'Tên remote branch không hợp lệ' };
        safeRef(remote, 'remote');
        safeRef(name, 'branch');

        const { name: defaultBranch } = await branches.resolveDefaultBranch(cwd);
        if (name === defaultBranch) return { error: `Không thể xóa branch mặc định "${name}"` };

        const pushed = await git.run(['push', remote, '--delete', name], cwd, REMOTE_TIMEOUT_MS);
        if (pushed.error) return { error: message(pushed) };
        return { branch: name };
      } catch (e: any) {
        console.error('[git:delete-remote-branch] Error:', e);
        return { error: e?.message || String(e) };
      }
    },

    remoteBranchExists: async (root: string, branch: string): Promise<{ exists: boolean }> => {
      const name = (branch || '').trim();
      if (!name || name.startsWith('-')) return { exists: false };
      const ref = await git.run(['show-ref', '--verify', '--quiet', `refs/remotes/origin/${name}`], path.resolve(root));
      return { exists: !ref.error };
    },
  };
};