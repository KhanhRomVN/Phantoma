/**
 * ------------------------------------------------------------------
 * Tag Types
 * ------------------------------------------------------------------
 * Định nghĩa kiểu dữ liệu liên quan đến tag và tool.
 *
 * Main types:
 * - TagCategory   : Phân loại tag (tool | ui)
 * - TagDefinition : Định nghĩa một tag trong registry
 * - ToolType      : Union các tool id
 * - TagType       : Union của toàn bộ tag
 *
 * Electron adaptation:
 * - Giữ các field mở rộng (category/clickable/validateFuzzyMatch/params/mcp)
 *   làm optional vì module registry ngoài feature vẫn khai báo theo shape cũ;
 *   blocks/tool-catalog của Zen core chỉ đọc các field chuẩn.
 * ------------------------------------------------------------------
 */

// ─── Types ──────────────────────────────────────────────────────────────
import type { McpToolDefinition } from "./mcp.types";

export interface TagDefinition {
  id: string;
  title?: string | null;
  timeout?: number;
  revertEffect?: 'undo' | 'restore' | 'remove';
  features?: {
    showFileStats?: boolean;
    isFileMutation?: boolean;
    /** Electron (module registry): false = click không kích hoạt gì. */
    clickable?: boolean;
    /** Electron (module registry): bật fuzzy-match validation. */
    validateFuzzyMatch?: boolean;
  };
  /** Electron (module registry): phân loại tag. */
  category?: "tool" | "ui";
  /** Electron (module registry): khai báo params bắt buộc/tuỳ chọn. */
  params?: {
    required: string[];
    optional?: string[];
  };
  /** Electron (module registry): tool mở qua MCP gateway. */
  mcp?: Omit<McpToolDefinition, "name">;
}

export type ToolType = string;
export type TagType = ToolType;
