/**
 * ------------------------------------------------------------------
 * Runtime IPC Handlers
 * ------------------------------------------------------------------
 * - runtime:start-service → URL của service theo tên (spawn lại nếu đã thoát).
 * Dev mode: service chạy ngoài, URL lấy từ Gateway.
 * ------------------------------------------------------------------
 */

import { ipcMain } from 'electron';
import { startService } from '../../services/server-spawner';

export function setupRuntimeHandlers(): void {
  ipcMain.handle('runtime:start-service', (_event, name: string) => startService(name));
}
