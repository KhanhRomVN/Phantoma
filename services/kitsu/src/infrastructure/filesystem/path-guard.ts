import fs from 'fs/promises';
import path from 'path';

export class PathAccessError extends Error {
  readonly status = 403;
}

function isInside(root: string, target: string): boolean {
  const relative = path.relative(root, target);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

// ASSUMED: LibraryRoot chỉ do app ghi; không chống được symlink bị tráo giữa lúc kiểm tra và lúc dùng.
let locateProject: ((folder: string) => string | undefined) | undefined;

export function setProjectLocator(locator: (folder: string) => string | undefined): void {
  locateProject = locator;
}

export async function resolveInside(root: string, relativePath: string): Promise<string> {
  if (path.isAbsolute(relativePath) || relativePath.includes('\0')) {
    throw new PathAccessError('Path must be relative');
  }
  const [folder, ...rest] = path.normalize(relativePath).split(path.sep);
  const external = locateProject?.(folder);
  if (external) {
    root = external;
    relativePath = rest.join(path.sep) || '.';
  }
  const realRoot = await fs.realpath(root);
  const target = path.resolve(realRoot, relativePath);
  if (!isInside(realRoot, target)) throw new PathAccessError('Path escapes library root');

  let current = realRoot;
  for (const segment of path.relative(realRoot, target).split(path.sep).filter(Boolean)) {
    current = path.join(current, segment);
    const stats = await fs.lstat(current).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (!stats) break;
    if (stats.isSymbolicLink()) {
      const real = await fs.realpath(current).catch(() => null);
      if (!real || !isInside(realRoot, real)) throw new PathAccessError('Symlink escapes library root');
    }
  }
  return target;
}