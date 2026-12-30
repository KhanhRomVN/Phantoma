/**
 * ------------------------------------------------------------------
 * Agent Types
 * ------------------------------------------------------------------
 * Kiểu dữ liệu dùng chung cho các agent trong workflow đa agent:
 * định danh, loại agent và message giữa các agent. Hằng số theo agent
 * nằm ở registries/agent.registry.ts (adapter của agents/agent.registry
 * bên Zen VSCode).
 *
 * Electron adaptation:
 * - AgentType là literal union (VSCode suy động qua require.context).
 * - ORCHESTRATOR_AGENT giữ id 'orchestrator' theo dữ liệu persist
 *   hiện có của app (VSCode đã đổi sang 'leader' kèm migration).
 *
 * Main types:
 * - AgentId, ParticipantId, AgentType : Định danh và loại agent
 * - USER_ID             : ID cố định của người dùng
 * - WorkflowAgent       : Thông tin một agent trong workflow
 * - ParticipantSnapshot : Ảnh chụp thông tin người tham gia
 * - WorkflowMessage     : Message trao đổi giữa các agent
 * ------------------------------------------------------------------
 */


// ─── Types ──────────────────────────────────────────────────────────────
export type AgentId = string;

export const USER_ID = 'user';
export type ParticipantId = AgentId | typeof USER_ID;

// Id loại agent. Electron: union tĩnh khai báo ở đây; VSCode: string động
// suy từ agents/*/prompts/*/metas.ts. WorkflowAgentId (workflow_agent.types)
// là union rộng theo module — giữ làm tham chiếu chéo.
export type AgentType =
  | 'orchestrator'
  | 'executor'
  | 'planner'
  | 'reviewer'
  | 'tester'
  | 'recon_planner'
  | 'recon_web'
  | 'recon_local'
  | 'recon_verifier'
  | 'recon_synthesizer'
  | 'emulate_planner'
  | 'emulate_browser'
  | 'emulate_cli'
  | 'emulate_analyzer';

export interface WorkflowAgent {
  id: AgentId;
  name: string;
  title?: string;
  type: AgentType;
  color: string;
  conversationId?: string | null;
  chatConversationId?: string | null;
}

export interface ParticipantSnapshot {
  name: string;
  type?: AgentType;
  color?: string;
  providerId?: string;
  modelId?: string;
}

export interface WorkflowMessage {
  id: string;
  from: ParticipantId;
  to: ParticipantId;
  content: string;
  time: string;
  timestamp: number;
  conversationId?: string | null;
  fromInfo?: ParticipantSnapshot;
  toInfo?: ParticipantSnapshot;
}


// Default orchestrator agent (electron: id cố định 'orchestrator')
export const ORCHESTRATOR_AGENT: WorkflowAgent = {
  id: 'orchestrator',
  name: 'Orchestrator',
  title: 'Team coordinator',
  type: 'orchestrator',
  color: '#A78BFA',
};
