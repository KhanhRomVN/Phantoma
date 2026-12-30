/**
 * ------------------------------------------------------------------
 * Tool Catalog Service
 * ------------------------------------------------------------------
 * Nguồn sự thật duy nhất về "tool nào tồn tại, parse/render/execute thế
 * nào" cho feature chat. Đối ứng electron của services/tool-catalog
 * bên Zen VSCode, khác biệt ở nguồn ghép:
 *
 * - VSCode: TOOL_REGISTRY = CODE_TOOL_REGISTRY (agents/tool.registry) + BLOCK_REGISTRY.
 * - Electron: tool nghiệp vụ do từng module (Code/Emulate/Recon...) khai báo
 *   qua ZenModule.tagRegistry + executors/parsers/renderers và đăng ký qua
 *   registries/module.registry; block chat lõi nằm ở blocks/block.registry.
 *   Catalog gộp hai nguồn thành ToolDefinition thống nhất (cache theo
 *   registryVersion, tự tính lại khi module đăng ký mới).
 *
 * Main exports:
 * - TOOL_REGISTRY / TOOL_DEFS : Registry hợp nhất (block + module)
 * - getToolDef(), toolsWhere(), FILE_TOOLS, READ_ONLY_AGENT_TOOLS
 * - isContentTool / isPassiveBlock / isInteractionBlock / isCollapsibleTool
 * - isFileMutationTool / getFileMutationToolNames
 * - isToolClickable / getAllToolTypes / shouldShowFileStats
 * - getToolTimeout / getToolLabel / MCP_TOOLS
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
import {
  BookOpen,
  FilePlus,
  FileSearch,
  FileText,
  FolderTree,
  Pencil,
  Search,
  Terminal,
  Trash2,
} from "lucide-react";
import {
  TOOL_TIMEOUT,
  type ToolDefinition,
} from "../types/tool/tool-definition";
import type { McpToolDefinition } from "../types/tool/mcp.types";
import type { TagDefinition } from "../types/tool/tag.types";
import { BLOCK_REGISTRY } from "../blocks/block.registry";
import { getZenModules, getRegistryVersion } from "./module.registry";
import type { ExecutorContext, ExecutorOptions, ToolExecutor } from "../types/tool/executor.types";

export * from "../types/tool/tool-definition";

// ─── Module tool defs (lazy) ─────────────────────────────────────────────

/**
 * Đổi TagDefinition + đăng ký executor/parser/renderer của module thành
 * ToolDefinition mà catalog dùng chung. Module đăng ký runtime qua
 * modules/module.loader nên phải resolve sau (không thể ở module-scope).
 */
const moduleDefs = (): ToolDefinition[] => {
  const defs: ToolDefinition[] = [];
  for (const mod of getZenModules()) {
    for (const [id, tagAny] of Object.entries(mod.tagRegistry ?? {})) {
      const tag = tagAny as TagDefinition;
      const executor = mod.executors?.[id];
      const renderer = mod.renderers?.[id];
      defs.push({
        id,
        title: tag.title ?? null,
        timeout: tag.timeout,
        revertEffect: tag.revertEffect,
        features: tag.features,
        mcp: tag.mcp,
        // Clickable mặc định true; chỉ false khi module khai báo rõ
        hidden: tag.features?.clickable === false ? true : undefined,
        parse: mod.parsers?.[id],
        loadExecutor: executor
          ? async () =>
              ({
                execute: async (
                  action: any,
                  ctx: ExecutorContext,
                  options?: ExecutorOptions,
                ) => executor(action, ctx, options),
              }) as ToolExecutor
          : undefined,
        loadRenderer: renderer ? async () => renderer : undefined,
        isFile: tag.features?.showFileStats === true ? true : undefined,
        isFileMutation: tag.features?.isFileMutation === true ? true : undefined,
      });
    }
  }
  return defs;
};

// ─── Merged registry (cache theo registryVersion) ────────────────────────

const CORE_DEFS = Object.values(BLOCK_REGISTRY) as ToolDefinition[];

// Tool của module đăng ký qua TagDefinition (không có icon) nên gán icon theo id cho badge/ToolCallItem
const TOOL_ICONS: Record<string, ToolDefinition["icon"]> = {
  read_file: { Icon: FileText, color: "#4fc1ff" },
  write_to_file: { Icon: FilePlus, color: "#4ec9b0" },
  replace_in_file: { Icon: Pencil, color: "#dcdcaa" },
  delete_file: { Icon: Trash2, color: "#f14c4c" },
  list_files: { Icon: FolderTree, color: "#c586c0" },
  find_files: { Icon: FileSearch, color: "#ce9178" },
  grep: { Icon: Search, color: "#569cd6" },
  run_command: { Icon: Terminal, color: "#b5cea8" },
  read_skill: { Icon: BookOpen, color: "#d7ba7d" },
};

const cache = { version: -1, byId: new Map<string, ToolDefinition>(), defs: [] as ToolDefinition[] };

const currentDefs = (): ToolDefinition[] => {
  const version = getRegistryVersion();
  if (cache.version !== version) {
    const byId = new Map<string, ToolDefinition>();
    // Block lõi ghi trước, module ghi sau: chỉ field có giá trị mới được đè, để module
    // khai báo trùng tên mà thiếu parser/fromJson không làm mất của định nghĩa trước
    for (const def of [...CORE_DEFS, ...moduleDefs()]) {
      const defined = Object.fromEntries(
        Object.entries(def).filter(([, value]) => value !== undefined),
      );
      byId.set(def.id, { icon: TOOL_ICONS[def.id], ...byId.get(def.id), ...defined } as ToolDefinition);
    }
    cache.version = version;
    cache.byId = byId;
    cache.defs = Array.from(byId.values());
  }
  return cache.defs;
};

const currentById = (): Map<string, ToolDefinition> => {
  currentDefs();
  return cache.byId;
};

/** Registry hợp nhất — Proxy để luôn thấy module đăng ký sau bootstrap. */
export const TOOL_REGISTRY = new Proxy({} as Record<string, ToolDefinition>, {
  get(_t, prop: string) {
    // Caller dùng cả id ('conversation_title') lẫn key của BLOCK_REGISTRY ('conversationTitle')
    const alias = BLOCK_REGISTRY[prop as keyof typeof BLOCK_REGISTRY]?.id;
    return currentById().get(alias ?? prop);
  },
  has(_t, prop: string) {
    return currentById().has(prop);
  },
  ownKeys(_t) {
    return Array.from(currentById().keys());
  },
  getOwnPropertyDescriptor(_t, prop: string) {
    if (currentById().has(prop)) {
      return { enumerable: true, configurable: true };
    }
    return undefined;
  },
});

type ToolRegistry = typeof TOOL_REGISTRY;

export type ToolName = ToolRegistry[keyof ToolRegistry]["id"];
export type DocToolName = Exclude<ToolName, "receive_message">;

/** Danh sách definition hợp nhất (Proxy: phản ánh đúng trạng thái registry). */
export const TOOL_DEFS = new Proxy([] as ToolDefinition[], {
  get(_t, prop: string) {
    const defs = currentDefs();
    const val = (defs as any)[prop];
    return typeof val === "function" ? val.bind(defs) : val;
  },
});

export const MCP_TOOLS: McpToolDefinition[] = new Proxy([] as McpToolDefinition[], {
  get(_t, prop: string) {
    const defs = currentDefs()
      .filter((def) => def.mcp)
      .map((def) => ({ name: def.id, ...def.mcp! }));
    const val = (defs as any)[prop];
    return typeof val === "function" ? val.bind(defs) : val;
  },
});

const TOOL_DEF_BY_ID = {
  get: (id: string): ToolDefinition | undefined => currentById().get(id),
};

export const getToolDef = (id: string): ToolDefinition | undefined =>
  TOOL_DEF_BY_ID.get(id);

export const toolsWhere = (flag: "isFile" | "isReadOnlyAgent"): DocToolName[] =>
  currentDefs()
    .filter((def) => def[flag])
    .map((def) => def.id as DocToolName);

export const FILE_TOOLS: DocToolName[] = toolsWhere("isFile");
export const READ_ONLY_AGENT_TOOLS: DocToolName[] =
  toolsWhere("isReadOnlyAgent");

export const isContentTool = (type: string): boolean =>
  !!getToolDef(type)?.isContent;

export const CONTENT_TOOLS: string[] = new Proxy([] as string[], {
  get(_t, prop: string) {
    const defs = currentDefs()
      .filter((def) => def.isContent)
      .map((def) => def.id);
    const val = (defs as any)[prop];
    return typeof val === "function" ? val.bind(defs) : val;
  },
});

export const isPassiveBlock = (type: string): boolean => {
  const role = getToolDef(type)?.sectionRole;
  return role === "prose" || role === "silent";
};

export const isInteractionBlock = (type: string): boolean =>
  getToolDef(type)?.sectionRole === "interaction";

export const isCollapsibleTool = (type: string): boolean => {
  const def = getToolDef(type);
  return !!def && !def.keepExpanded;
};

export const isFileMutationTool = (name: string): boolean =>
  !!getToolDef(name)?.isFileMutation;

export const getFileMutationToolNames = (): string[] =>
  currentDefs()
    .filter((def) => def.isFileMutation)
    .map((def) => def.id);

export const isToolClickable = (type: string): boolean => {
  const def = getToolDef(type);
  return !!def && !def.hidden && !!def.loadExecutor;
};

export const getAllToolTypes = (): string[] =>
  currentDefs().map((def) => def.id).filter(isToolClickable);

export const shouldShowFileStats = (type: string): boolean =>
  getToolDef(type)?.features?.showFileStats ?? false;

export const getToolTimeout = (type: string): number =>
  getToolDef(type)?.timeout ?? TOOL_TIMEOUT.default;

export const getToolLabel = (type: string): string =>
  getToolDef(type)?.title ?? type.toUpperCase().replace(/_/g, " ");
