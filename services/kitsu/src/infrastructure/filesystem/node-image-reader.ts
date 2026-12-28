import fs from 'fs/promises';
import path from 'path';
import { AppError } from '../../application/errors/app.error';
import type { ImageReaderPort } from '../../application/ports/filesystem/image-reader.port';
import { resolveInside } from './path-guard';

const MAX_BYTES = 20 * 1024 * 1024;
const MIME_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

export class NodeImageReader implements ImageReaderPort {
  constructor(private readonly libraryRoot: string) {}

  async readDataUrl(relativePath: string): Promise<string> {
    const mimeType = MIME_TYPES[path.extname(relativePath).toLowerCase()];
    if (!mimeType) throw new AppError('Unsupported image type');
    const file = await resolveInside(this.libraryRoot, relativePath);
    const stats = await fs.stat(file).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') throw new AppError('Image not found', 404);
      throw error;
    });
    if (stats.size > MAX_BYTES) throw new AppError('Image is too large to preview', 413);
    return `data:${mimeType};base64,${(await fs.readFile(file)).toString('base64')}`;
  }
}