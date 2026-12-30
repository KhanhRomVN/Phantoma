import fs from 'fs/promises';
import path from 'path';
import { AppError } from '../../application/errors/app.error';
import type { CoverStoragePort } from '../../application/ports/filesystem/cover-storage.port';
import { resolveInside } from './path-guard';
import type { VolumeCover, VolumeCoverStoragePort } from '../../application/ports/filesystem/volume-cover-storage.port';

const MAX_BYTES = 5 * 1024 * 1024;
const MIME_TYPES: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

export class NodeCoverStorage implements CoverStoragePort, VolumeCoverStoragePort {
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

  async listCovers(projectFolder: string): Promise<VolumeCover[]> {
    const main = await this.readCover(projectFolder);
    const entries = await this.volumeFiles(projectFolder);
    const covers = await Promise.all(
      entries.map(async ({ file, volume, fullPath }) => {
        const data = await fs.readFile(fullPath);
        const mimeType = MIME_TYPES[path.extname(file)];
        return {
          volume,
          file,
          dataUrl: `data:${mimeType};base64,${data.toString('base64')}`,
          primary: !!main && main.data.equals(data),
        };
      }),
    );
    if (covers.length || !main) return covers.sort((a, b) => a.volume - b.volume);
    const dataUrl = `data:${main.mimeType};base64,${main.data.toString('base64')}`;
    return [{ volume: 1, file: 'cover', dataUrl, primary: true }];
  }

  async importVolumeCover(sourcePath: string, projectFolder: string, volume: number): Promise<void> {
    const hadCover = await this.readCover(projectFolder);
    const replacesPrimary = (await this.listCovers(projectFolder)).some((c) => c.volume === volume && c.primary);
    // importCover kiểm tra file nguồn, nên gọi trước khi xóa ảnh cũ của volume
    const extension = path.extname(sourcePath).toLowerCase().replace('.jpeg', '.jpg');
    const stats = await fs.lstat(sourcePath).catch(() => null);
    if (!path.isAbsolute(sourcePath) || !MIME_TYPES[extension] || !stats?.isFile()) {
      throw new AppError('path must be an absolute png, jpg or webp file');
    }
    if (stats.size > MAX_BYTES) throw new AppError('Cover must be 5MB or smaller');
    const folder = await resolveInside(this.libraryRoot, path.join(projectFolder, 'covers'));
    await fs.mkdir(folder, { recursive: true });
    const old = (await this.volumeFiles(projectFolder)).filter((c) => c.volume === volume);
    await Promise.all(old.map((c) => fs.rm(c.fullPath, { force: true })));
    await fs.copyFile(sourcePath, path.join(folder, `vol_${volume}${extension}`));
    if (!hadCover || replacesPrimary) await this.importCover(sourcePath, projectFolder);
  }

  async setPrimaryCover(projectFolder: string, volume: number): Promise<void> {
    const found = (await this.volumeFiles(projectFolder)).find((c) => c.volume === volume);
    if (!found) throw new AppError('Cover file not found', 404);
    await this.importCover(found.fullPath, projectFolder);
  }

  async removeVolumeCover(projectFolder: string, volume: number): Promise<void> {
    const covers = await this.listCovers(projectFolder);
    const target = covers.find((c) => c.volume === volume);
    if (!target) return;
    const matches = (await this.volumeFiles(projectFolder)).filter((c) => c.volume === volume);
    await Promise.all(matches.map((c) => fs.rm(c.fullPath, { force: true })));
    if (!target.primary) return;
    const folder = await resolveInside(this.libraryRoot, path.join(projectFolder, 'covers'));
    await Promise.all(Object.keys(MIME_TYPES).map((ext) => fs.rm(path.join(folder, `cover${ext}`), { force: true })));
    const next = (await this.volumeFiles(projectFolder))[0];
    if (next) await this.importCover(next.fullPath, projectFolder);
  }

  private async volumeFiles(projectFolder: string) {
    const folder = await resolveInside(this.libraryRoot, path.join(projectFolder, 'covers'));
    const names = await fs.readdir(folder).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return [] as string[];
      throw error;
    });
    return names.flatMap((file) => {
      const match = /^vol_(\d+(?:\.\d+)?)\.(png|jpg|webp)$/.exec(file);
      return match ? [{ file, volume: Number(match[1]), fullPath: path.join(folder, file) }] : [];
    });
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