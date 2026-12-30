/**
 * ------------------------------------------------------------------
 * Agent Constants
 * ------------------------------------------------------------------
 * Hằng số agent của hệ đa-module electron: màu theo AgentType, danh sách
 * workflow agent ids theo module và tên event điều khiển panel agent.
 * ORCHESTRATOR_AGENT nằm ở types/agent/agents.types.ts; các hàm tra cứu
 * agent nằm ở registries/agent.registry.ts (adapter của
 * agents/agent.registry.ts bên Zen VSCode).
 */

// ─── Imports ────────────────────────────────────────────────────────────
import type { AgentType } from '../types/agent/agents.types';
import type { WorkflowAgentId } from '../types/agent/workflow_agent.types';

export const AGENT_TYPE_COLORS: Record<AgentType, string> = {
  orchestrator: '#A78BFA', // purple
  executor: '#60A5FA', // blue
  planner: '#34D399', // green
  reviewer: '#F59E0B', // amber
  tester: '#94A3B8', // slate
  recon_planner: '#22D3EE', // cyan
  recon_web: '#38BDF8', // sky
  recon_local: '#A3E635', // lime
  recon_verifier: '#FB923C', // orange
  recon_synthesizer: '#F472B6', // pink
  emulate_planner: '#C084FC', // violet
  emulate_browser: '#60A5FA', // blue
  emulate_cli: '#34D399', // green
  emulate_analyzer: '#F59E0B', // amber
};

export const OPEN_AGENT_PANEL_EVENT = 'zen:open-agent-panel';
export const FOCUS_AGENT_PANEL_EVENT = 'zen:focus-agent-panel';
export const CLOSE_AGENT_PANEL_EVENT = 'zen:close-agent-panel';

export const CODE_WORKFLOW_AGENT_IDS: WorkflowAgentId[] = [
  'orchestrator',
  'planner',
  'executor',
  'reviewer',
  'tester',
];

export const RECON_WORKFLOW_AGENT_IDS: WorkflowAgentId[] = [
  'recon_planner',
  'recon_web',
  'recon_local',
  'recon_verifier',
  'recon_synthesizer',
];

export const EMULATE_WORKFLOW_AGENT_IDS: WorkflowAgentId[] = [
  'emulate_planner',
  'emulate_browser',
  'emulate_cli',
  'emulate_analyzer',
];
