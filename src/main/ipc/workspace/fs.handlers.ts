/**
 * ------------------------------------------------------------------
 * IPC File System Handlers
 * ------------------------------------------------------------------
 * IPC cho Renderer: đọc/ghi file.
 *
 * Channels:
 * - fs:read-file        : Đọc nội dung text từ một file
 * - fs:list-dir         : Liệt kê mục trong một thư mục
 * - fs:write-file       : Ghi đè hoặc tạo mới file

 *
 * Functions:
 * - setupFSHandlers()   : Đăng ký toàn bộ handler ở trên
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Electron ──
import { ipcMain } from 'electron';

// ── Node.js ──
import * as fs from 'fs';
import * as path from 'path';

// ─── Setup ───────────────────────────────────────────────────────────────────

export function setupFSHandlers() {
  // File read/write
  ipcMain.handle('fs:read-file', async (_, filePath: string) => {
    if (!fs.existsSync(filePath)) throw new Error('File not found: ' + filePath);
    for (let attempt = 0; attempt < 5; attempt++) {
      const content = fs.readFileSync(filePath, 'utf-8');
      const stat = fs.statSync(filePath);
      if (content.length > 0 || stat.size === 0) return content;
      if (attempt < 4) {
        await new Promise((r) => setTimeout(r, 100 * (attempt + 1)));
      }
    }
    return fs.readFileSync(filePath, 'utf-8');
  });

  ipcMain.handle('fs:list-dir', async (_, dirPath: string) => {
    const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
    return entries.map((entry) => {
      const fullPath = path.join(dirPath, entry.name);
      const isDirectory = entry.isSymbolicLink()
        ? (fs.statSync(fullPath, { throwIfNoEntry: false })?.isDirectory() ?? false)
        : entry.isDirectory();
      return { name: entry.name, path: fullPath, isDirectory };
    });
  });

  ipcMain.handle('fs:write-file', async (_, filePath: string, content: string) => {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content, 'utf-8');
    return true;
  });
}
