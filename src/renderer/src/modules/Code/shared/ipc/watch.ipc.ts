/**
 * ------------------------------------------------------------------
 * Watch IPC
 * ------------------------------------------------------------------
 * Wrapper mỏng quanh window.api cho kênh IPC theo dõi file đơn lẻ.
 * Watcher thư mục/Git đã chuyển sang Code server (code-events.client.ts).
 *
 * Main types:
 * - Listener : Kiểu hàm lắng nghe sự kiện IPC
 *
 * Main constants:
 * - watchIpc : Tập hàm watch/unwatch file và đăng ký listener thay đổi
 * ------------------------------------------------------------------
 */

// ─── Functions ───────────────────────────────────────────────────────────────
const api = () => (window as any).api;

// ─── Types ───────────────────────────────────────────────────────────────────
type Listener = (event: any, ...args: any[]) => void;

// ─── Constants ───────────────────────────────────────────────────────────────
export const watchIpc = {
  watchFile: (filePath: string): Promise<any> => api().invoke('fs:watch-file', filePath),
  unwatchFile: (filePath: string): Promise<any> => api().invoke('fs:unwatch-file', filePath),
  onFileChanged: (listener: Listener): (() => void) => api().on('fs:file-changed', listener),
};