import type { ParsedResponse } from '../chat/response.types';

export const TOOL_FORMAT_IDS = ['xml', 'json'] as const;

export type ToolFormatId = (typeof TOOL_FORMAT_IDS)[number];

/**
 * Alias giữ tương thích với các file port từ Zen VSCode
 * (bên kia kiểu này tên là ToolFormat và sống ở shared/types/tool-format).
 */
export type ToolFormat = ToolFormatId;

/** Format mặc định khi caller không chỉ định (đối ứng DEFAULT_TOOL_FORMAT của VSCode). */
export const DEFAULT_TOOL_FORMAT: ToolFormatId = 'json';

export interface ToolCallSpec {
  tool: string;
  params: Record<string, unknown>;
}

export type ToolCallSerializer = (call: ToolCallSpec) => string;

export interface ToolFormatDefinition {
  id: ToolFormatId;
  label: string;
  description: string;
  colorVar: string;
  normalize?: (content: string) => string;
  parse?: (content: string, base: ParsedResponse, feature?: string | null) => ParsedResponse | null;
  serializeCall?: ToolCallSerializer;
}