import path from 'path';
import { safeRef, type GitDeps } from './git-helpers';

type Deps = Pick<GitDeps, 'git' | 'fileSystem' | 'tree'>;

export type SyncStatus = 'added' | 'modified' | 'deleted';
export interface SyncFile {
  path: string;
  status: SyncStatus;
  added: number;
  deleted: number;
}
export type BranchDiffResult = { error: string } | { files: SyncFile[]; srcWt?: string };

const CHUNK = 200;
const HASH_CHUNK = 200;

const contained = (base: string, rel: string): string => {
  const abs = path.resolve(base, rel);
  const r = path.relative(base, abs);
  if (!r || r === '..' || r.startsWith(`..${path.sep}`) || path.isAbsolute(r)) {
    throw new Error(`Invalid path: ${rel}`);
  }
  return abs;
};

const countLines = (buf: Buffer): number => {
  if (buf.length === 0) return 0;
  let n = 0;
  for (const b of buf) if (b === 10) n++;
  return buf[buf.length - 1] === 10 ? n : n + 1;
};

const splitNul = (s: string): string[] => s.split('\0').filter(Boolean);

export const createGitBranchSyncService = ({ git, fileSystem, tree }: Deps) => {
  const message = (e: unknown): string => (e as Error)?.message || String(e);

  const findBranchWorktree = async (cwd: string, ref: string): Promise<string> => {
    const wtList = await git.run(['worktree', 'list', '--porcelain'], cwd);
    for (const block of wtList.stdout.split(/\n\s*\n/)) {
      const rows = block.split('\n').map((l) => l.trim());
      if (!rows.includes(`branch refs/heads/${ref}`)) continue;
      return rows.find((l) => l.startsWith('worktree '))?.slice(9) ?? '';
    }
    return '';
  };

  const listWorktreeFiles = async (dir: string): Promise<Set<string>> => {
    const [all, gone] = await Promise.all([
      git.run(['ls-files', '-z', '--cached', '--others', '--exclude-standard'], dir),
      git.run(['ls-files', '-z', '--deleted'], dir),
    ]);
    const removed = new Set(splitNul(gone.stdout));
    return new Set(splitNul(all.stdout).filter((p) => !removed.has(p)));
  };

  const noIndexNumstat = async (a: string, b: string, cwd: string) => {
    const res = await git.run(['diff', '--no-index', '--numstat', '--', a, b], cwd);
    const [x, y] = (res.stdout || '').split('\t');
    return { added: parseInt(x, 10) || 0, deleted: parseInt(y, 10) || 0 };
  };

  const noIndexDiff = async (a: string, b: string, cwd: string): Promise<string> =>
    (await git.run(['diff', '--no-index', '--no-color', '--', a, b], cwd)).stdout || '';

  const withHeader = (raw: string, filePath: string): string =>
    raw.replace(/^diff --git .*$/m, `diff --git a/${filePath} b/${filePath}`);

  // Source branch is checked out in another worktree: compare real working trees (incl. uncommitted files)
  const readWorktreeDiff = async (cwd: string, srcWt: string): Promise<BranchDiffResult> => {
    const [srcFiles, tgtFiles] = await Promise.all([listWorktreeFiles(srcWt), listWorktreeFiles(cwd)]);
    const files: SyncFile[] = [];
    const both: string[] = [];
    for (const p of srcFiles) {
      if (tgtFiles.has(p)) {
        both.push(p);
        continue;
      }
      try {
        const buf = await tree.readBuffer(contained(srcWt, p));
        files.push({ path: p, status: 'added', added: countLines(buf), deleted: 0 });
      } catch {
        /* unreadable in source — skip */
      }
    }
    for (const p of tgtFiles) {
      if (srcFiles.has(p)) continue;
      let lines = 0;
      try {
        lines = countLines(await tree.readBuffer(contained(cwd, p)));
      } catch {
        /* unreadable — count stays 0 */
      }
      files.push({ path: p, status: 'deleted', added: 0, deleted: lines });
    }
    const modified: string[] = [];
    for (let i = 0; i < both.length; i += 16) {
      await Promise.all(
        both.slice(i, i + 16).map(async (p) => {
          try {
            const [a, b] = await Promise.all([
              tree.readBuffer(contained(cwd, p)),
              tree.readBuffer(contained(srcWt, p)),
            ]);
            if (!a.equals(b)) modified.push(p);
          } catch {
            /* unreadable — skip */
          }
        }),
      );
    }
    for (let i = 0; i < modified.length; i += 8) {
      await Promise.all(
        modified.slice(i, i + 8).map(async (p) => {
          const st = await noIndexNumstat(contained(cwd, p), contained(srcWt, p), cwd);
          files.push({ path: p, status: 'modified', added: st.added, deleted: st.deleted });
        }),
      );
    }
    files.sort((a, b) => a.path.localeCompare(b.path));
    return { files, srcWt };
  };

  const readBranchDiff = async (root: string, ref: string): Promise<BranchDiffResult> => {
    const cwd = path.resolve(root);
    if (!ref) return { error: 'Thiếu branch nguồn' };
    safeRef(ref, 'source branch');
    const verify = await git.run(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], cwd);
    if (verify.error) return { error: `Branch nguồn "${ref}" không tồn tại` };
    const srcWt = await findBranchWorktree(cwd, ref);
    if (srcWt && path.resolve(srcWt) !== cwd) return readWorktreeDiff(cwd, srcWt);

    const [names, nums] = await Promise.all([
      git.run(['diff', '-R', '--no-renames', '--name-status', '-z', ref], cwd),
      git.run(['diff', '-R', '--no-renames', '--numstat', '-z', ref], cwd),
    ]);
    if (names.error) return { error: names.stderr || names.error.message };
    const stats = new Map<string, { added: number; deleted: number }>();
    for (const rec of nums.stdout.split('\0')) {
      const [a, d, ...rest] = rec.split('\t');
      const p = rest.join('\t');
      if (p) stats.set(p, { added: parseInt(a, 10) || 0, deleted: parseInt(d, 10) || 0 });
    }
    const parts = splitNul(names.stdout);
    const files: SyncFile[] = [];
    for (let i = 0; i + 1 < parts.length; i += 2) {
      const code = parts[i][0];
      const status: SyncStatus = code === 'A' ? 'added' : code === 'D' ? 'deleted' : 'modified';
      const st = stats.get(parts[i + 1]) ?? { added: 0, deleted: 0 };
      files.push({ path: parts[i + 1], status, added: st.added, deleted: st.deleted });
    }
    const known = new Set(files.map((f) => f.path));
    const untracked = await git.run(['ls-files', '--others', '--exclude-standard', '-z'], cwd);
    for (const p of splitNul(untracked.stdout)) {
      if (known.has(p)) continue;
      const inRef = await git.run(['cat-file', '-e', `${ref}:${p}`], cwd);
      if (!inRef.error) continue;
      let lines = 0;
      try {
        lines = countLines(await tree.readBuffer(contained(cwd, p)));
      } catch {
        /* unreadable file — count stays 0 */
      }
      files.push({ path: p, status: 'deleted', added: 0, deleted: lines });
    }

    const identical = new Set<string>();
    const addedFiles = files.filter((f) => f.status === 'added');
    if (addedFiles.length > 0) {
      const lsTree = await git.run(['ls-tree', '-r', '-z', ref], cwd);
      const refHash = new Map<string, string>();
      if (!lsTree.error) {
        for (const rec of splitNul(lsTree.stdout)) {
          const tab = rec.indexOf('\t');
          refHash.set(rec.slice(tab + 1), rec.slice(0, tab).split(' ')[2]);
        }
      }
      for (let i = 0; i < addedFiles.length; i += HASH_CHUNK) {
        const present: string[] = [];
        for (const f of addedFiles.slice(i, i + HASH_CHUNK)) {
          if (await fileSystem.exists(contained(cwd, f.path))) present.push(f.path);
        }
        if (present.length === 0) continue;
        const hashes = await git.run(['hash-object', '--', ...present], cwd);
        if (hashes.error) continue;
        const wt = hashes.stdout.split('\n').filter(Boolean);
        present.forEach((p, idx) => {
          if (refHash.get(p) === wt[idx]) identical.add(p);
        });
      }
    }

    const ignored = new Set<string>();
    for (let i = 0; i < files.length; i += CHUNK) {
      const chunk = files.slice(i, i + CHUNK).map((f) => f.path);
      const res = await git.run(['check-ignore', '--no-index', '-z', '--', ...chunk], cwd);
      splitNul(res.stdout).forEach((p) => ignored.add(p));
    }
    return { files: files.filter((f) => !ignored.has(f.path) && !identical.has(f.path)) };
  };

  return {
    preview: async (root: string, sourceRef: string): Promise<BranchDiffResult> => {
      try {
        return await readBranchDiff(root, (sourceRef || '').trim());
      } catch (e) {
        console.error('[git:branch-sync-preview] Error:', e);
        return { error: message(e) };
      }
    },

    unpushedFiles: async (root: string, branch: string): Promise<{ error: string } | { files: string[] }> => {
      try {
        const cwd = path.resolve(root);
        const b = (branch || '').trim();
        if (!b) return { error: 'Thiếu branch nguồn' };
        safeRef(b, 'branch');
        const files = new Set<string>();

        const remote = await git.run(['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${b}`], cwd);
        if (!remote.error) {
          const res = await git.run(['diff', '--name-only', '--no-renames', '-z', `origin/${b}...${b}`], cwd);
          splitNul(res.stdout).forEach((p) => files.add(p));
        } else {
          const res = await git.run(
            ['log', b, '--not', '--remotes', '--name-only', '--pretty=format:'],
            cwd,
          );
          res.stdout
            .split('\n')
            .filter(Boolean)
            .forEach((p) => files.add(p));
        }

        const wt = await findBranchWorktree(cwd, b);
        if (wt) {
          const st = await git.run(['status', '--porcelain', '-z', '--untracked-files=all'], wt);
          const parts = st.stdout.split('\0');
          for (let i = 0; i < parts.length; i++) {
            const rec = parts[i];
            if (rec.length < 4) continue;
            files.add(rec.slice(3));
            if (rec[0] === 'R' || rec[0] === 'C') i++;
          }
        }
        return { files: Array.from(files) };
      } catch (e) {
        console.error('[git:unpushed-files] Error:', e);
        return { error: message(e) };
      }
    },

    worktreeFileDiff: async (
      targetPath: string,
      sourcePath: string,
      filePath: string,
    ): Promise<{ error: string } | { diff: string }> => {
      try {
        if (!targetPath || !sourcePath || !filePath) return { error: 'Thiếu đường dẫn hoặc file' };
        const target = path.resolve(targetPath);
        const mine = contained(target, filePath);
        const theirs = contained(path.resolve(sourcePath), filePath);
        const [hasMine, hasTheirs] = await Promise.all([fileSystem.exists(mine), fileSystem.exists(theirs)]);
        const raw = await noIndexDiff(hasMine ? mine : '/dev/null', hasTheirs ? theirs : '/dev/null', target);
        return { diff: withHeader(raw, filePath) };
      } catch (e) {
        console.error('[git:worktree-file-diff] Error:', e);
        return { error: message(e) };
      }
    },

    fileDiff: async (root: string, sourceRef: string, filePath: string): Promise<{ error: string } | { diff: string }> => {
      try {
        const cwd = path.resolve(root);
        const ref = (sourceRef || '').trim();
        if (!ref || !filePath) return { error: 'Thiếu branch nguồn hoặc file' };
        safeRef(ref, 'source branch');
        const mine = contained(cwd, filePath);
        const srcWt = await findBranchWorktree(cwd, ref);
        let raw = '';
        if (srcWt && path.resolve(srcWt) !== cwd) {
          const theirs = contained(path.resolve(srcWt), filePath);
          const [hasMine, hasTheirs] = await Promise.all([fileSystem.exists(mine), fileSystem.exists(theirs)]);
          raw = await noIndexDiff(hasMine ? mine : '/dev/null', hasTheirs ? theirs : '/dev/null', cwd);
        } else {
          const res = await git.run(
            ['diff', '--no-color', '--no-renames', '-R', ref, '--', `:(literal)${filePath}`],
            cwd,
          );
          if (res.error) return { error: res.stderr || res.error.message };
          raw = res.stdout;
          if (!raw) {
            const inRef = await git.run(['cat-file', '-e', `${ref}:${filePath}`], cwd);
            if (inRef.error && (await fileSystem.exists(mine))) raw = await noIndexDiff(mine, '/dev/null', cwd);
          }
        }
        return { diff: withHeader(raw, filePath) };
      } catch (e) {
        console.error('[git:branch-sync-file-diff] Error:', e);
        return { error: message(e) };
      }
    },

    apply: async (
      root: string,
      sourceRef: string,
      paths: string[],
    ): Promise<{ error: string } | { applied: number }> => {
      try {
        const cwd = path.resolve(root);
        const ref = (sourceRef || '').trim();
        const diff = await readBranchDiff(cwd, ref);
        if ('error' in diff) return diff;
        const wanted = new Set(paths ?? []);
        const targets = diff.files.filter((f) => wanted.has(f.path));
        if (diff.srcWt) {
          for (const f of targets) {
            const dest = contained(cwd, f.path);
            if (f.status === 'deleted') {
              await fileSystem.remove(dest);
              continue;
            }
            await fileSystem.mkdirp(path.dirname(dest));
            await fileSystem.copyFile(contained(diff.srcWt, f.path), dest);
          }
          return { applied: targets.length };
        }
        const restore = targets.filter((f) => f.status !== 'deleted').map((f) => `:(literal)${f.path}`);
        for (let i = 0; i < restore.length; i += CHUNK) {
          const res = await git.run(
            ['restore', `--source=${ref}`, '--worktree', '--', ...restore.slice(i, i + CHUNK)],
            cwd,
          );
          if (res.error) return { error: res.stderr || res.error.message };
        }
        for (const f of targets.filter((t) => t.status === 'deleted')) {
          await fileSystem.remove(contained(cwd, f.path));
        }
        return { applied: targets.length };
      } catch (e) {
        console.error('[git:branch-sync-apply] Error:', e);
        return { error: message(e) };
      }
    },
  };
};