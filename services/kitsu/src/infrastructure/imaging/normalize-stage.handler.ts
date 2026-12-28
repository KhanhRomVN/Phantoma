import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import { resolveInside } from '../filesystem/path-guard';

const IMAGE_FILE = /\.(png|jpe?g|webp)$/i;

// Ghi vào thư mục staging rồi mới đổi tên; output cũ được giữ lại theo version.
export async function normalizeChapter(
  libraryRoot: string,
  chapterPath: string,
  onProgress: (progress: number) => void,
  isCancelled: () => boolean,
): Promise<boolean> {
  const raw = await resolveInside(libraryRoot, `${chapterPath}/00_raw`);
  const output = await resolveInside(libraryRoot, `${chapterPath}/01_normalize`);
  const names = (await fs.readdir(raw)).filter((name) => IMAGE_FILE.test(name)).sort();
  if (names.length === 0) throw new Error('No images in 00_raw');

  const staging = path.join(output, `.staging-${Date.now()}`);
  await fs.mkdir(staging, { recursive: true });
  try {
    for (const [index, name] of names.entries()) {
      if (isCancelled()) return false;
      const source = await resolveInside(libraryRoot, `${chapterPath}/00_raw/${name}`);
      await sharp(source)
        .rotate()
        .grayscale()
        .normalise()
        .png()
        .toFile(path.join(staging, `${String(index + 1).padStart(3, '0')}.png`));
      onProgress(Math.round(((index + 1) / names.length) * 100));
    }
    const pages = path.join(output, 'pages');
    await fs.rename(pages, path.join(output, `pages_${Date.now()}`)).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') throw error;
    });
    await fs.rename(staging, pages);
    return true;
  } finally {
    await fs.rm(staging, { recursive: true, force: true });
  }
}