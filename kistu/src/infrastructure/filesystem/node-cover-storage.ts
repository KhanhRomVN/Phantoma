import fs from 'fs/promises';
import path from 'path';
import { AppError } from '../../application/errors/app.error';
import type { CoverStoragePort } from '../../application/ports/filesystem/cover-storage.port';
import { resolveInside } from './path-guard';

const MAX_BYTES = 5 * 1024 * 1024;
const MIME_TYPES: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

export class NodeCoverStorage implements CoverStoragePort {
  constructor(private readonly libraryRoot: string) {}

  async importCover(sourcePath: string, projectFolder: string): Promise<void> {
    const extension = path.extname(sourcePath).toLowerCase().replace('.jpeg', '.jpg');
    if (!path.isAbsolute(sourcePath) || !MIME_TYPES[extension]) {
      throw new AppError('path must be an absolute png, jpg or webp file');
    }
    const stats = await fs.lstat(sourcePath).catch(() => null);
    if (!stats?.isFile()) throw new AppError('Cover file not found', 404);
    if (stats.size > MAX_BYTES) throw new AppError('Cover must be 5MB or smaller');

    const folder = await resolveInside(this.libraryRoot, path.join(projectFolder, 'covers'));
    await fs.mkdir(folder, { recursive: true });
    await fs.copyFile(sourcePath, path.join(folder, `cover${extension}`));
    const others = Object.keys(MIME_TYPES).filter((item) => item !== extension);
    await Promise.all(others.map((item) => fs.rm(path.join(folder, `cover${item}`), { force: true })));
  }

  async readCover(projectFolder: string) {
    for (const [extension, mimeType] of Object.entries(MIME_TYPES)) {
      const file = await resolveInside(this.libraryRoot, path.join(projectFolder, 'covers', `cover${extension}`));
      try {
        return { mimeType, data: await fs.readFile(file) };
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }
    }
    return null;
  }
}