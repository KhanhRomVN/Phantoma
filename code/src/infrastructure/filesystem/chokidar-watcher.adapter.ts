import chokidar, { FSWatcher } from 'chokidar';
import fs from 'fs';
import path from 'path';
import type { GitMetadataChangeReason } from '../../application/models/filesystem-event.types';
import type {
  FileSystemWatcherEvent,
  FileSystemWatcherPort,
  FileSystemWatchHandle,
} from '../../application/ports/filesystem-watcher.port';

const PROJECT_IGNORED = [/[\/\\](node_modules|\.git)[\/\\]./, '**/log.log'];

async function resolveGitDir(root: string): Promise<string | null> {
  const dotGit = path.join(root, '.git');
  try {
    const stat = await fs.promises.stat(dotGit);
    if (stat.isDirectory()) return dotGit;
    const content = await fs.promises.readFile(dotGit, 'utf-8');
    const match = content.match(/^gitdir:\s*(.+)$/m);
    return match ? path.resolve(root, match[1].trim()) : null;
  } catch {
    return null;
  }
}

function toGitReason(relativePath: string): GitMetadataChangeReason | null {
  if (relativePath === 'index') return 'git-index';
  if (relativePath === 'HEAD') return 'git-head';
  if (relativePath === 'refs' || relativePath.startsWith('refs' + path.sep)) return 'git-ref';
  return null;
}

export class ChokidarWatcherAdapter implements FileSystemWatcherPort {
  async watch(root: string, onEvent: (event: FileSystemWatcherEvent) => void): Promise<FileSystemWatchHandle> {
    const watchers: FSWatcher[] = [];

    const projectWatcher = chokidar.watch(root, {
      ignored: PROJECT_IGNORED,
      persistent: true,
      ignoreInitial: true,
      depth: 99,
    });
    projectWatcher.on('all', (type, filePath) => onEvent({ kind: 'fs', type, path: filePath }));
    projectWatcher.on('error', (error) => onEvent({ kind: 'error', message: error.message }));
    watchers.push(projectWatcher);

    const gitDir = await resolveGitDir(root);
    if (gitDir) {
      const gitWatcher = chokidar.watch(gitDir, {
        ignored: (candidate: string) => {
          const relative = path.relative(gitDir, candidate);
          return relative !== '' && toGitReason(relative) === null;
        },
        persistent: true,
        ignoreInitial: true,
        depth: 6,
      });
      gitWatcher.on('all', (_type, filePath) => {
        const reason = toGitReason(path.relative(gitDir, filePath));
        if (reason) onEvent({ kind: 'git', reason });
      });
      gitWatcher.on('error', (error) => onEvent({ kind: 'error', message: error.message }));
      watchers.push(gitWatcher);
    }

    return {
      close: async () => {
        await Promise.allSettled(watchers.map((watcher) => watcher.close()));
      },
    };
  }
}