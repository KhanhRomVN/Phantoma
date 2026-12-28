/**
 * ------------------------------------------------------------------
 * MCP Tool Sets
 * ------------------------------------------------------------------
 * Mọi tool đều có định nghĩa `mcp` trong CODE_TAG_REGISTRY, nhưng tool nào
 * thực sự được mở cho ChatGPT phụ thuộc vào mode đang dùng: single-agent
 * (prompts/code) hoặc các agent role của multi-agent.
 *
 * Main functions:
 * - getActiveMcpToolNames() : Tên tool được mở theo mode của session hiện tại
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Stores ──
import { getOpenAgentIds } from '@renderer/widgets/Zen/context/AgentWorkspace';
import { useWorkflowStore } from '@renderer/widgets/Zen/features/chat/stores/workflow.store';
import { TOOL_DOCS } from './prompts/code/tools-reference';
import { ORCHESTRATOR_TOOLS } from './prompts/orchestrator/tools-reference';
import { PLANNER_TOOLS } from './prompts/planner/tools-reference';
import { REVIEWER_TOOLS } from './prompts/reviewer/tools-reference';

// ─── Constants ──────────────────────────────────────────────────────────
const SINGLE_AGENT_TOOLS: string[] = TOOL_DOCS.map((doc) => doc[0]);

const EXECUTOR_TOOLS: string[] = [
  'read_file',
  'write_to_file',
  'replace_in_file',
  'list_files',
  'find_files',
  'grep',
  'delete_file',
  'run_command',
  'send_message',
];

const ROLE_TOOLS: Record<string, readonly string[]> = {
  orchestrator: ORCHESTRATOR_TOOLS,
  planner: PLANNER_TOOLS,
  executor: EXECUTOR_TOOLS,
  reviewer: REVIEWER_TOOLS,
};

// ─── Functions ──────────────────────────────────────────────────────────
// ASSUMED: không bật multi-agent = single-agent; ngược lại gộp tool của các agent role đang mở
const readToggle = (key: string): boolean => {
  try {
    const v = localStorage.getItem(key);
    return v === null ? true : v === 'true';
  } catch {
    return true;
  }
};

// ASSUMED: đọc trực tiếp localStorage cùng key với SettingsContext (mặc định bật khi chưa có giá trị)
export const getActiveMcpToolNames = (): string[] => {
  const skillOn = readToggle('zen-use-skill-enabled');
  return getModeMcpToolNames().filter((name) => {
    if (name === 'read_skill') return skillOn;
    return true;
  });
};

const getModeMcpToolNames = (): string[] => {
  const agentIds = getOpenAgentIds();
  if (agentIds.length === 0) {
    return SINGLE_AGENT_TOOLS;
  }

  const workflow = useWorkflowStore.getState();
  const names = new Set<string>();
  for (const id of agentIds) {
    const role = workflow.getAgent(id)?.type ?? id;
    (ROLE_TOOLS[role] ?? []).forEach((name) => names.add(name));
  }
  const result = names.size > 0 ? Array.from(names) : SINGLE_AGENT_TOOLS;
  return result;
};
