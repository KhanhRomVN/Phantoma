import crypto from 'crypto';
import { constants } from 'fs';
import fs from 'fs/promises';
import path from 'path';
import type { ProjectFileSystemPort } from '../../application/ports/filesystem/project-file-system.port';
import { resolveInside } from './path-guard';

function isMissing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === 'ENOENT';
}

export class NodeProjectFileSystem implements ProjectFileSystemPort {
  constructor(private readonly root: string) {}

  async readJson<T>(relativePath: string): Promise<T | null> {
    const target = await resolveInside(this.root, relativePath);
    try {
      return JSON.parse(await fs.readFile(target, 'utf8')) as T;
    } catch (error) {
      if (isMissing(error)) return null;
      throw error;
    }
  }

  async writeJson(relativePath: string, data: unknown): Promise<void> {
    const target = await resolveInside(this.root, relativePath);
    await fs.mkdir(path.dirname(target), { recursive: true });
    const temp = `${target}.${crypto.randomUUID()}.tmp`;
    try {
      const handle = await fs.open(temp, 'wx');
      try {
        await handle.writeFile(`${JSON.stringify(data, null, 2)}\n`);
        await handle.sync();
      } finally {
        await handle.close();
      }
      await fs.rename(temp, target);
    } finally {
      await fs.rm(temp, { force: true });
    }
  }

  async writeFile(relativePath: string, data: Uint8Array): Promise<void> {
    const target = await resolveInside(this.root, relativePath);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, data, { flag: 'wx' });
  }

  async listDirectories(relativePath: string): Promise<string[]> {
    const target = await resolveInside(this.root, relativePath);
    const entries = await fs.readdir(target, { withFileTypes: true });
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  }

  async listFiles(relativePath: string): Promise<string[]> {
    const target = await resolveInside(this.root, relativePath);
    const entries = await fs.readdir(target, { withFileTypes: true }).catch((error) => {
      if (isMissing(error)) return [];
      throw error;
    });
    return entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
  }

  async createDirectory(relativePath: string): Promise<void> {
    const target = await resolveInside(this.root, relativePath);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.mkdir(target);
  }

  async copyFile(sourceRelativePath: string, targetRelativePath: string): Promise<void> {
    const source = await resolveInside(this.root, sourceRelativePath);
    const target = await resolveInside(this.root, targetRelativePath);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.copyFile(source, target, constants.COPYFILE_EXCL);
  }

  async rename(fromRelativePath: string, toRelativePath: string): Promise<void> {
    const from = await resolveInside(this.root, fromRelativePath);
    const to = await resolveInside(this.root, toRelativePath);
    const existing = await fs.lstat(to).catch((error) => {
      if (isMissing(error)) return null;
      throw error;
    });
    // Kiểm tra rồi mới rename: đủ cho một process ghi; cần lock nếu worker cũng rename.
    if (existing) throw Object.assign(new Error('Target already exists'), { status: 409 });
    await fs.rename(from, to);
  }
}