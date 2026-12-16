/**
 * ------------------------------------------------------------------
 * Workflow Types
 * ------------------------------------------------------------------
 * Workflow identity và scope — một phiên cộng tác giữa orchestrator
 * và các agent con. Workflow gắn với module scope (e.g. code worktree)
 * và orchestrator conversation.
 * ------------------------------------------------------------------
 */

/**
 * Workflow lifecycle state.
 */
export type WorkflowState = 'active' | 'paused' | 'completed' | 'cancelled';

/**
 * Workflow — phạm vi cộng tác agent.
 * Gắn với moduleId, module scope (e.g. code:<worktreeId>),
 * và orchestrator conversation ID.
 */
export interface Workflow {
  /** Unique workflow ID */
  id: string;
  /** Module ID (e.g. 'code', 'recon', 'emulate') */
  moduleId: string;
  /** Module scope string từ getConversationScope() (e.g. 'code:<worktreeId>') */
  moduleScope: string | null;
  /** Orchestrator conversation ID (null nếu chưa có conversation) */
  orchestratorConversationId: string | null;
  /** Workflow lifecycle state */
  state: WorkflowState;
  /** Timestamp khi workflow được tạo (milliseconds) */
  createdAt: number;
  /** Timestamp khi workflow được cập nhật lần cuối (milliseconds) */
  updatedAt: number;
  /** Metadata bổ sung (optional) */
  metadata?: Record<string, any>;
}