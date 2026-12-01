import { constants, promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { FileTreePort, FileTreeStat } from '../../application/ports/file-tree.port';

export class NodeFileTreeAdapter implements FileTreePort {
  lstat(targetPath: string): Promise<FileTreeStat | null> {
    return fs.lstat(targetPath).catch(() => null);
  }

  readdir(dirPath: string): Promise<string[]> {
    return fs.readdir(dirPath).catch(() => [] as string[]);
  }

  readBuffer(filePath: string): Promise<Buffer> {
    return fs.readFile(filePath);
  }

  copyFileClone(src: string, dest: string): Promise<void> {
    return fs.copyFile(src, dest, constants.COPYFILE_FICLONE);
  }

  async copySymlink(src: string, dest: string): Promise<void> {
    await fs.symlink(await fs.readlink(src), dest);
  }

  removeTree(targetPath: string): Promise<void> {
    return fs.rm(targetPath, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  }

  tmpPath(name: string): string {
    return join(tmpdir(), name);
  }

  // ASSUMED: Electron coi *.asar như archive nên tắt noAsar quanh cả thao tác copy/xóa (giữ hành vi của handler Main cũ)
  async withoutAsar<T>(fn: () => Promise<T>): Promise<T> {
    const proc = process as NodeJS.Process & { noAsar?: boolean };
    const prev = proc.noAsar;
    proc.noAsar = true;
    try {
      return await fn();
    } finally {
      proc.noAsar = prev;
    }
  }
}