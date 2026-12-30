/**
 * ------------------------------------------------------------------
 * Desktop Notify (Electron adapter)
 * ------------------------------------------------------------------
 * Hiện notification desktop qua Electron IPC (notification:show).
 * Đối ứng các notifyDesktop mà bản electron cũ gọi trong useChatLLM;
 * bản VSCode không có (webview hiển thị trong UI).
 * ------------------------------------------------------------------
 */

// ─── Services ──
import { ipcService } from '@renderer/services/ipc.service';

export const notifyDesktop = (title: string, body: string): void => {
  try {
    ipcService.invoke('notification:show', { title, body })?.catch(() => {});
  } catch {
    // ignore — notification là best-effort
  }
};
