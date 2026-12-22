import { constants } from 'fs';
import fs from 'fs/promises';
import path from 'path';
import type { RawFolder, SourceScannerPort } from '../../application/ports/filesystem/source-scanner.port';
import { AppError } from '../../application/errors/app.error';
import { resolveInside } from './path-guard';

const IMAGE_FILE = /\.(png|jpe?g|webp)$/i;

async function listImages(folder: string): Promise<string[]> {
  const entries = await fs.readdir(folder, { withFileTypes: true });
  // isFile() loại symlink nên không copy được file trỏ ra ngoài.
  return entries.filter((entry) => entry.isFile() && IMAGE_FILE.test(entry.name)).map((entry) => entry.name);
}

export class NodeSourceScanner implements SourceScannerPort {
  constructor(private readonly libraryRoot: string) {}

  async scan(sourcePath: string): Promise<RawFolder[]> {
    const entries = await fs.readdir(this.checkRoot(sourcePath), { withFileTypes: true });
    const folders: RawFolder[] = [];
    for (const entry of entries.filter((item) => item.isDirectory())) {
      const folder = path.join(sourcePath, entry.name);
      const images = await listImages(folder);
      if (images.length === 0) continue;
      const sizes = await Promise.all(images.map(async (name) => (await fs.stat(path.join(folder, name))).size));
      folders.push({ name: entry.name, fileCount: images.length, sizeBytes: sizes.reduce((sum, size) => sum + size, 0) });
    }
    return folders;
  }

  async copyImages(sourcePath: string, folderName: string, targetRelativePath: string): Promise<number> {
    if (folderName !== path.basename(folderName) || folderName === '..' || folderName === '.') {
      throw new AppError('name is invalid');
    }
    const folder = path.join(this.checkRoot(sourcePath), folderName);
    if (!(await fs.lstat(folder)).isDirectory()) throw new AppError('Raw folder not found', 404);
    const images = await listImages(folder);
    const target = await resolveInside(this.libraryRoot, targetRelativePath);
    await fs.mkdir(target, { recursive: true });
    for (const name of images) {
      await fs.copyFile(path.join(folder, name), path.join(target, name), constants.COPYFILE_EXCL);
    }
    return images.length;
  }

  private checkRoot(sourcePath: string): string {
    if (!path.isAbsolute(sourcePath)) throw new AppError('Source path must be absolute');
    return sourcePath;
  }
}