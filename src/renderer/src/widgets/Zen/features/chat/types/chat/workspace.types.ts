/**
 * ------------------------------------------------------------------
 * Workspace Types
 * ------------------------------------------------------------------
 * Kiểu dữ liệu cho file/folder trong workspace.
 *
 * Main types:
 * - WorkspaceItem : File hoặc folder trong workspace
 * ------------------------------------------------------------------
 */

// ─── Types ──────────────────────────────────────────────────────────────
export interface WorkspaceItem {
  path: string;
  type: "file" | "folder";
  lastModified?: number;
  size?: number;
}

/** Electron: user-defined rule được inject vào system prompt. */
export interface Rule {
  id: string;
  name: string;
  content: string;
  createdAt: number;
  updatedAt: number;
}
