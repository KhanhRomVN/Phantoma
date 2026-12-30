import type { ComponentType } from 'react';
import type { ToolExecutor } from '../tool/executor.types';
import type { ToolFormatId } from '../tool/tool_format.types';

export interface SystemPromptDescriptor {
  /** Get capabilities for this prompt */
  getCapabilities: () => ZenModuleCapabilities;
  /** Build the full system prompt */
  buildPrompt: (config: any) => string;
  /** Build tool format reminder for DSML fallback (optional) */
  buildToolFormatReminder?: (toolFormat: ToolFormatId) => string;
}

export interface ZenModulePrompts {
  /** Map of promptId -> descriptor. Main prompt uses module id as key (e.g. 'code', 'emulate', 'recon') */
  systemPrompts: Map<string, SystemPromptDescriptor>;
}

/**
 * Một tính năng có tập lựa chọn riêng cho từng system prompt.
 * - `options` ≥ 2 phần tử: UI hiện selector với đúng các lựa chọn này.
 * - `options` 1 phần tử: giá trị cố định, UI ẩn selector.
 */
export interface SelectableCapability {
  options: readonly string[];
  default: string;
}

/** Các feature riêng của từng system prompt. Bỏ trống hoặc false = tắt. */
export interface ZenFeatureFlags {
  /** generate-commit-message */
  commitMessage?: boolean;
}

export interface ZenModuleCapabilities {
  promptLength?: boolean | SelectableCapability;
  styleCode?: boolean | SelectableCapability;
  features?: ZenFeatureFlags;
  skill?: boolean;
  toolFormats?: ToolFormatId[];
  multiAgent?: boolean;
}

export interface McpToolDefinition {
  name: string;
  title?: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties?: Record<string, unknown>;
    required?: string[];
  };
  annotations?: Record<string, unknown>;
}

export interface ZenModule {
  id: string;
  /** Tool module cho phép ChatGPT gọi qua MCP gateway; mỗi tool phải có executor cùng tên. */
  mcpTools?: McpToolDefinition[];
  /** Tên tool thực sự được mở qua MCP theo mode hiện tại; bỏ trống = mở toàn bộ `mcpTools`. */
  getMcpToolNames?: () => string[];
  /**
   * Tool MCP được mở theo role (agent type) khi multi-agent. Core (mcp/mcp-tool-sets)
   * suy role từ agent id qua workflow store rồi tra bảng này — logic sống ở core,
   * module chỉ khai báo dữ liệu. Bỏ trống = mọi agent dùng `singleAgentTools`.
   */
  roleTools?: Record<string, readonly string[]>;
  /** Tool MCP được mở ở chế độ single-agent; bỏ trống = toàn bộ `mcpTools`. */
  singleAgentTools?: readonly string[];
  /**
   * Id các workflow agent đang mở tab trong session active của module.
   * Core dùng để quyết định đang ở multi-agent hay single-agent; bỏ trống = single-agent.
   */
  getOpenAgentIds?: () => string[];
  tagRegistry?: Record<string, any>;
  executors: Record<string, ToolExecutor['execute']>;
  parsers?: Record<string, (inner: string) => Record<string, any>>;
  renderers?: Record<string, ComponentType<any>>;
  prompts?: ZenModulePrompts;
  capabilities?: ZenModuleCapabilities;
  services?: Record<string, any>;
  getConversationScope?: () => string | null;
}

export interface ResolvedSelectable {
  enabled: boolean;
  selectable: boolean;
  options: readonly string[];
  value: string;
}