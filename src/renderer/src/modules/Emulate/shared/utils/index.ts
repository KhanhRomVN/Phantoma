/**
 * ------------------------------------------------------------------
 * Utils Barrel Export
 * ------------------------------------------------------------------
 * Re-export tất cả utility functions của module Emulate.
 * Import từ đây thay vì import trực tiếp từ từng file.
 *
 * Usage:
 *   import { buildSourceTree, getRequestCategory } from '.';
 * ------------------------------------------------------------------
 */

// ─── Exports ────────────────────────────────────────────────────────────
// ── Source tree ──
export { buildSourceTree, parseUrl, formatSize } from '../../features/source/utils/source-tree.util';
export type { SourceNode, SourceTreeData } from '../../features/source/utils/source-tree.util';

// ── Request classifier ──
export { getRequestCategory } from '../../features/network/utils/request-classifier.util';
