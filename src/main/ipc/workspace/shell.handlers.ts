/**
 * ------------------------------------------------------------------
 * IPC Shell Handlers
 * ------------------------------------------------------------------
 * IPC cho Renderer: mở path/URL bằng ứng dụng hệ thống.
 *
 * Channels:
 * - shell:open-path     : Mở path bằng ứng dụng hệ thống
 * - shell:open-external : Mở URL http(s) bằng trình duyệt
 *
 * Functions:
 * - setupShellHandlers() : Đăng ký toàn bộ handler ở trên
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Electron ──
import { ipcMain, shell } from 'electron';

import { isSafeToOpen } from '../../utils/safe-path.util';

// ─── Setup ───────────────────────────────────────────────────────────────────

export function setupShellHandlers() {
  ipcMain.handle('shell:open-path', async (_, targetPath: string) => {
    if (!isSafeToOpen(targetPath)) return 'Opening this path is not allowed';
    return shell.openPath(targetPath);
  });

  ipcMain.handle('shell:open-external', async (_, url: string) => {
    if (!/^https?:\/\//i.test(url)) return { error: 'Only http(s) URLs are allowed' };
    await shell.openExternal(url);
    return { ok: true };
  });
}