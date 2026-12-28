import { ipcService } from '@renderer/services/ipc.service';
/**
 * ------------------------------------------------------------------
 * Dialog Service
 * ------------------------------------------------------------------
 * Service mỏng bọc ipcService.dialog để chọn file/thư mục từ hộp thoại hệ thống.
 *
 * Main functions:
 * - dialogService.selectPaths() : Chọn file hoặc folder, trả về mảng đường dẫn
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
// ── Services ──

// ─── Constants ───────────────────────────────────────────────────────────────
export const dialogService = {
  selectPaths: async (kind: 'file' | 'folder', multiple = true): Promise<string[]> => {
    const res = await ipcService.dialog.selectPaths({ kind, multiple });
    return res?.success ? (res.paths as string[]) : [];
  },
};