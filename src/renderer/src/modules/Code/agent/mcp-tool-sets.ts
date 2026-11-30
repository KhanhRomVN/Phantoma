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
import { useCodeStore } from '../shared/stores/code.store';
import { useWorkflowStore } from './stores/workflow.store';

// ── Prompts (nguồn sự thật về tool của từng mode) ──
import { TOOL_DOCS } from './prompts/code/tools-reference';
import { ORCHESTRATOR_TOOLS } from './prompts/orchestrator/tools-reference';
import { PLANNER_TOOLS } from './prompts/planner/tools-reference';
import { REVIEWER_TOOLS } from './prompts/reviewer/tools-reference';
import { TESTER_TOOLS } from './prompts/tester/tools-reference';

// ─── Constants ──────────────────────────────────────────────────────────
const SINGLE_AGENT_TOOLS: string[] = TOOL_DOCS.map((doc) => doc[0]);

// ASSUMED: executor prompt không export danh sách tool, lấy theo tool-validation.ts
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
  tester: TESTER_TOOLS,
};

// ─── Functions ──────────────────────────────────────────────────────────
// ASSUMED: session không có Zen tab gắn workflow agent = single-agent; ngược lại gộp tool của các agent role đang mở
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
  const memoryOn = readToggle('zen-memory-enabled');
  return getModeMcpToolNames().filter((name) => {
    if (name === 'read_skill') return skillOn;
    if (name === 'read_memory' || name === 'update_memory') return memoryOn;
    return true;
  });
};

const getModeMcpToolNames = (): string[] => {
  const code = useCodeStore.getState();
  const project = code.projects.find((p) => p.id === code.currentProjectId);
  const sessionId = code.activeWorkspaceSessionId;
  const agentIds = (project?.workspacePanels ?? [])
    .filter((p) => p.sessionId === sessionId && p.workflowAgentId)
    .map((p) => p.workflowAgentId as string);
  if (agentIds.length === 0) {
    console.warn('[DEBUG][McpToolSets] mode=single-agent', { sessionId, tools: SINGLE_AGENT_TOOLS });
    return SINGLE_AGENT_TOOLS;
  }

  const workflow = useWorkflowStore.getState();
  const names = new Set<string>();
  for (const id of agentIds) {
    const role = workflow.getAgent(id)?.type ?? id;
    (ROLE_TOOLS[role] ?? []).forEach((name) => names.add(name));
  }
  const result = names.size > 0 ? Array.from(names) : SINGLE_AGENT_TOOLS;
  console.warn('[DEBUG][McpToolSets] mode=multi-agent', { sessionId, agentIds, tools: result });
  return result;
};