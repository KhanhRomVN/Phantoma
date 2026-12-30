/**
 * ------------------------------------------------------------------
 * Tool Action Service
 * ------------------------------------------------------------------
 * Các helper thao tác trên danh sách tool action: gắn chỉ số và xác
 * định action bị ẩn do đang chờ duyệt action trước đó.
 *
 * Main functions:
 * - indexToolActions()        : Gắn _index cho từng action
 * - isActionHiddenByApproval(): Kiểm tra action có bị ẩn do chờ duyệt
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import type { ToolAction } from '../types/chat/response.types';
import type { ExecutableToolAction } from '../types/tool/executor.types';

// ─── Types ──────────────────────────────────────────────────────────────
export type IndexedToolAction = ToolAction & Required<Pick<ExecutableToolAction, "_index">>;

// ─── Functions ──────────────────────────────────────────────────────────
export const indexToolActions = (actions: ToolAction[]): IndexedToolAction[] =>
  actions.map((a, idx) => ({ ...a, _index: idx }));

export const isActionHiddenByApproval = (
  index: number,
  firstUnclickedActionIndex: number | undefined,
  isClicked: boolean,
): boolean =>
  firstUnclickedActionIndex !== undefined &&
  index > firstUnclickedActionIndex &&
  !isClicked;

