/**
 * ------------------------------------------------------------------
 * MCP Tool Sets
 * ------------------------------------------------------------------
 * Xác định danh sách tool MCP đang được mở theo chế độ hiện tại:
 * single-agent dùng toàn bộ tool, multi-agent dùng tool theo vai trò
 * của các agent đang mở tab. (Đồng bộ mcp/mcp-tool-sets.ts của Zen
 * VSCode: logic role → tools sống ở core; module chỉ khai báo dữ liệu
 * `roleTools` / `singleAgentTools` / `getOpenAgentIds`.)
 *
 * Main functions:
 * - getActiveMcpToolNames() : Lấy tên các tool MCP đang active
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Registries ──
import { getZenModules } from "../registries/module.registry";

// ── Stores ──
import { useWorkflowStore } from "../stores/workflow.store";

// ─── Functions ──────────────────────────────────────────────────────────
// Setting "Skills" của Zen — cùng key localStorage với SettingsContext, mặc định bật
const readSkillToggle = (): boolean => {
  try {
    const v = localStorage.getItem("zen-use-skill-enabled");
    return v === null ? true : v === "true";
  } catch {
    return true;
  }
};

const getModuleModeToolNames = (
  mod: ReturnType<typeof getZenModules>[number],
): string[] => {
  // Module tự gate tool theo mode riêng (override/legacy) thì ưu tiên
  const custom = mod.getMcpToolNames?.();
  if (custom?.length) return custom;

  const allNames = mod.mcpTools?.map((t) => t.name) ?? [];
  const single = mod.singleAgentTools ?? allNames;
  const openAgentIds = mod.getOpenAgentIds?.() ?? [];
  if (openAgentIds.length === 0) return [...single];

  const { getAgent } = useWorkflowStore.getState();
  const names = new Set<string>();
  for (const id of openAgentIds) {
    const role = getAgent(id)?.type ?? id;
    (mod.roleTools?.[role] ?? []).forEach((name) => names.add(name));
  }
  return names.size > 0 ? Array.from(names) : [...single];
};

/** Tool MCP đang active của MỘT module — dùng chung cho mcp-bridge (đăng ký theo scope) và UI probe. */
export const getModuleActiveMcpToolNames = (
  mod: ReturnType<typeof getZenModules>[number],
): string[] => {
  const names = getModuleModeToolNames(mod);
  // read_skill chỉ mở khi setting "Skills" bật
  return readSkillToggle() ? [...names] : names.filter((name) => name !== "read_skill");
};

export const getActiveMcpToolNames = (): string[] => {
  const names = new Set<string>();
  for (const mod of getZenModules()) {
    getModuleActiveMcpToolNames(mod).forEach((name) => names.add(name));
  }
  return Array.from(names);
};
