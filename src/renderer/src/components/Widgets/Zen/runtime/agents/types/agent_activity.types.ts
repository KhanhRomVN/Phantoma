/**
 * ------------------------------------------------------------------
 * Agent Activity Types
 * ------------------------------------------------------------------
 * Activity state và events — trạng thái runtime hiện tại của agent
 * (idle, waiting, generating, tool, approval).
 * ------------------------------------------------------------------
 */

/**
 * Agent activity state — trạng thái xử lý hiện tại.
 */
export type AgentActivityState = 'idle' | 'waiting' | 'generating' | 'tool' | 'approval' | 'error';

/**
 * Agent activity record — trạng thái runtime của một agent instance.
 * Activity là transient state, không persist; phục hồi thành idle/unknown
 * sau reload.
 */
export interface AgentActivity {
  /** Agent instance ID */
  agentInstanceId: string;
  /** Current activity state */
  state: AgentActivityState;
  /** Display label (e.g. 'Running grep...', 'Waiting for approval') */
  label?: string;
  /** Timestamp khi activity bắt đầu (milliseconds) */
  startedAt: number;
  /** Timestamp khi activity được cập nhật lần cuối (milliseconds) */
  updatedAt: number;
  /** Tool name (nếu state = 'tool') */
  toolName?: string;
  /** Error message (nếu state = 'error') */
  errorMessage?: string;
}

/**
 * Activity event từ Chat streaming/tool/approval lifecycle.
 */
export interface AgentActivityEvent {
  /** Agent instance ID */
  agentInstanceId: string;
  /** New activity state */
  state: AgentActivityState;
  /** Display label (optional) */
  label?: string;
  /** Tool name (optional) */
  toolName?: string;
  /** Error message (optional) */
  errorMessage?: string;
  /** Timestamp (milliseconds) */
  timestamp: number;
}