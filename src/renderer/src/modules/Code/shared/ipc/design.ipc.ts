/**
 * ------------------------------------------------------------------
 * Design API
 * ------------------------------------------------------------------
 * Wrapper gọi Code server (/design) cho quản lý design của project
 * trong Code module; giữ nguyên dạng kết quả { success, data, error }
 * để store không phải đổi.
 *
 * Main constants:
 * - designIpc : Tập hàm list/create/remove/update
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
// ── Services ──
import { request } from '@renderer/api/code/client';

// ─── Constants ───────────────────────────────────────────────────────────────
const enc = encodeURIComponent;

// ─── Functions ───────────────────────────────────────────────────────────────
async function call(run: () => Promise<unknown>): Promise<any> {
  try {
    return { success: true, data: await run() };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// ─── Constants ───────────────────────────────────────────────────────────────
export const designIpc = {
  list: (projectPath: string): Promise<any> =>
    call(() => request('GET', `/design?projectPath=${enc(projectPath)}`)),
  create: (projectPath: string, input: unknown): Promise<any> =>
    call(() => request('POST', '/design', { projectPath, input })),
  remove: (projectPath: string, designId: string): Promise<any> =>
    call(() => request('DELETE', `/design/${enc(designId)}?projectPath=${enc(projectPath)}`)),
  update: (projectPath: string, designId: string, graph: unknown): Promise<any> =>
    call(() => request('PUT', `/design/${enc(designId)}`, { projectPath, updates: graph })),
};