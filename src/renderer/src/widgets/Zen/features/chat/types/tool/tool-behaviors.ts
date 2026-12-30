/**
 * ------------------------------------------------------------------
 * Tool Behaviors Types
 * ------------------------------------------------------------------
 * Interface cho module-specific tool behaviors:
 * - Collapsed state mặc định (initial UI state)
 * - Dangerous command detection
 * - Display formatting helpers
 * ------------------------------------------------------------------
 */

import { ToolAction } from '../chat/response.types';

/**
 * Check if a tool should be initially collapsed in UI.
 * Return true if the tool should start collapsed.
 */
export type ToolCollapseChecker = (action: ToolAction) => boolean;

/**
 * Format tool params for markdown display (e.g., terminal id + command preview).
 * Return formatted string or null to use default.
 */
export type ToolMarkdownFormatter = (action: ToolAction) => string | null;

/**
 * Transform tool output for internal storage.
 * Used for special cases like list_files (parse to array).
 * Return transformed output or null to store raw cleanOutput.
 */
export type ToolOutputTransformer = (params: {
  action: ToolAction;
  cleanOutput: string;
  isError: boolean;
}) => any | null;
