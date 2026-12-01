/**
 * ------------------------------------------------------------------
 * FS IPC
 * ------------------------------------------------------------------
 * Wrapper mỏng quanh window.api cho các kênh IPC fs:* còn lại ở Main
 * (ghi file sau Save As, lấy home directory) trong Code module.
 * Replace All và validate paths đã chuyển sang Code server (codeApi.fs).
 *
 * Main constants:
 * - fsIpc : Tập hàm writeFile/getHomedir
 * ------------------------------------------------------------------
 */

// ─── Functions ───────────────────────────────────────────────────────────────
const api = () => (window as any).api;

// ─── Constants ───────────────────────────────────────────────────────────────
export const fsIpc = {
  writeFile: (filePath: string, content: string): Promise<any> => api().invoke('fs:write-file', filePath, content),
  getHomedir: (): Promise<any> => api().invoke('fs:get-homedir'),
};