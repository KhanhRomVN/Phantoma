import fs from 'fs/promises';
import path from 'path';
import { resolveInside } from '../filesystem/path-guard';
import { createZip } from './zip-writer';

// ASSUMED: chưa có typeset nên nguồn export là ảnh đã normalize.
export async function exportChapter(
  libraryRoot: string,
  chapterPath: string,
  onProgress: (progress: number) => void,
  isCancelled: () => boolean,
): Promise<boolean> {
  const pages = await resolveInside(libraryRoot, `${chapterPath}/01_normalize/pages`);
  const names = (await fs.readdir(pages)).filter((name) => name.endsWith('.png')).sort();
  if (names.length === 0) throw new Error('No normalized pages to export');

  const entries: { name: string; data: Buffer }[] = [];
  for (const [index, name] of names.entries()) {
    if (isCancelled()) return false;
    const file = await resolveInside(libraryRoot, `${chapterPath}/01_normalize/pages/${name}`);
    entries.push({ name, data: await fs.readFile(file) });
    onProgress(Math.round(((index + 1) / names.length) * 90));
  }

  const zip = createZip(entries);
  for (const format of ['cbz', 'zip']) {
    const folder = await resolveInside(libraryRoot, `${chapterPath}/06_export/${format}`);
    await fs.mkdir(folder, { recursive: true });
    const temp = path.join(folder, `.chapter.${format}.tmp`);
    await fs.writeFile(temp, zip);
    await fs.rename(temp, path.join(folder, `chapter.${format}`));
  }
  return true;
}