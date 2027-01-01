import * as fs from 'fs';
import * as path from 'path';

const writeRoots = new Set<string>();

const EXECUTABLE_EXT = /\.(desktop|sh|bash|exe|bat|cmd|com|msi|ps1|vbs|jar|appimage|app|command|run|scr|lnk)$/i;

function realResolve(target: string): string {
  let current = path.resolve(target);
  const rest: string[] = [];
  while (!fs.existsSync(current) && path.dirname(current) !== current) {
    rest.unshift(path.basename(current));
    current = path.dirname(current);
  }
  return path.join(fs.realpathSync(current), ...rest);
}

export function allowWriteRoot(dir: string): void {
  writeRoots.add(realResolve(dir));
}

export function isWritablePath(target: string): boolean {
  // Symlink treo sẽ ghi ra ngoài root nên từ chối mọi symlink
  if (fs.lstatSync(target, { throwIfNoEntry: false })?.isSymbolicLink()) return false;
  const resolved = realResolve(target);
  return [...writeRoots].some((root) => {
    const relative = path.relative(root, resolved);
    return relative !== '' && relative.split(path.sep)[0] !== '..' && !path.isAbsolute(relative);
  });
}

// ASSUMED: vẫn cho mở file thường (cây file đang dùng), chỉ chặn file có thể chạy
export function isSafeToOpen(target: string): boolean {
  if (!path.isAbsolute(target)) return false;
  const stat = fs.statSync(target, { throwIfNoEntry: false });
  if (!stat) return false;
  const real = fs.realpathSync(target);
  if (EXECUTABLE_EXT.test(real)) return false;
  return stat.isDirectory() || process.platform === 'win32' || (stat.mode & 0o111) === 0;
}