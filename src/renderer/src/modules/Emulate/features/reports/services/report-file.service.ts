/**
 * ------------------------------------------------------------------
 * Report File Service
 * ------------------------------------------------------------------
 * Quản lý file code (.html, .css, .js) bên trong mỗi report qua
 * HTTP API của emulate server:
 *
 *   ~/.phantoma/emulate/{targetId}/reports/report:{reportId}/code/
 *     ├── index.html
 *     ├── style.css
 *     └── script.js
 *
 * Chỉ chấp nhận file phẳng (không thư mục con), đuôi .html/.css/.js.
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Services ──
import { ipcService } from '@renderer/services/ipc.service';
import { emulateApi } from '@renderer/modules/Emulate/shared/emulate.api';

// ─── Types ──────────────────────────────────────────────────────────────
export interface ReportFileEntry {
  name: string;
  path: string;
  type: 'file' | 'folder';
  size?: number;
}

const ALLOWED_EXTENSIONS = ['.html', '.css', '.js', '.json'];

/** Kiểm tra tên file hợp lệ: phẳng, đúng đuôi, không chứa ký tự nguy hiểm. */
function validateFileName(fileName: string): boolean {
  if (!fileName || fileName.includes('/') || fileName.includes('\\') || fileName.includes('..')) {
    return false;
  }
  const lower = fileName.toLowerCase();
  const isValid = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
  return isValid;
}

/**
 * Resolve `report_<n>` (index hiển thị từ list_reports) sang ID thật của report trong DB.
 * Nếu `reportRef` không khớp dạng index mapping, trả về nguyên giá trị
 * (giả định caller đã truyền ID thật). Ném lỗi nếu index out-of-range
 * để tránh âm thầm ghi nhầm vào folder rác.
 */
async function resolveReportId(targetId: string, reportRef: string): Promise<string> {
  const match = /^report_(\d+)$/i.exec(reportRef.trim());
  if (!match) {
    return reportRef;
  }

  const idx = parseInt(match[1], 10) - 1;
  const res = await emulateApi.listReports(targetId);
  if (!res.success) {
    throw new Error(`Cannot resolve ${reportRef}: ${res.error || 'failed to list reports'}`);
  }
  const reports = res.data || [];
  if (idx < 0 || idx >= reports.length) {
    throw new Error(`Cannot resolve ${reportRef}: index out of range (total ${reports.length})`);
  }
  const resolvedId = reports[idx].id;
  return resolvedId;
}

async function reportUrl(targetId: string, reportId: string): Promise<string> {
  const actualId = await resolveReportId(targetId, reportId);
  return `/api/v1/targets/${encodeURIComponent(targetId)}/reports/${encodeURIComponent(actualId)}`;
}

async function fileUrl(targetId: string, reportId: string, fileName: string): Promise<string> {
  if (!validateFileName(fileName)) {
    throw new Error('Invalid file name: ' + fileName);
  }
  return `${await reportUrl(targetId, reportId)}/files/${encodeURIComponent(fileName)}`;
}

/** Trả về đường dẫn tuyệt đối tới thư mục code của report (tạo nếu chưa có). */
export async function getReportCodeDir(targetId: string, reportId: string): Promise<string> {
  const url = `${await reportUrl(targetId, reportId)}/code-dir`;
  return (await emulateApi.client.get<{ path: string }>(url)).path;
}

export const reportFileService = {
  /** Liệt kê toàn bộ file code trong report (chỉ file, bỏ folder). */
  async listFiles(targetId: string, reportId: string): Promise<ReportFileEntry[]> {
    const url = `${await reportUrl(targetId, reportId)}/files`;
    try {
      const entries = await emulateApi.client.get<ReportFileEntry[]>(url);
      if (!Array.isArray(entries)) return [];
      return entries.filter((e) => e.type === 'file' && validateFileName(e.name));
    } catch {
      return [];
    }
  },

  /** Đọc nội dung file code. */
  async readFile(targetId: string, reportId: string, fileName: string): Promise<string> {
    const url = await fileUrl(targetId, reportId, fileName);
    return (await emulateApi.client.get<{ content: string }>(url)).content;
  },

  /** Ghi nội dung file code (tạo mới hoặc ghi đè). */
  async writeFile(
    targetId: string,
    reportId: string,
    fileName: string,
    content: string,
  ): Promise<boolean> {
    await emulateApi.client.put(await fileUrl(targetId, reportId, fileName), { content });
    return true;
  },

  /** Xóa file code. */
  async deleteFile(targetId: string, reportId: string, fileName: string): Promise<boolean> {
    await emulateApi.client.del(await fileUrl(targetId, reportId, fileName));
    return true;
  },

  /** Mở folder chứa code của report bằng file manager của OS. */
  async openFolder(targetId: string, reportId: string): Promise<boolean> {
    const dir = await getReportCodeDir(targetId, reportId);
    await ipcService.invoke('shell:open-path', dir);
    return true;
  },
};
