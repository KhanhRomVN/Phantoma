/**
 * ------------------------------------------------------------------
 * Agent Usage Types
 * ------------------------------------------------------------------
 * Token count và message count theo workflow/agent.
 * Usage tracking với provider metadata khi có.
 * ------------------------------------------------------------------
 */

/**
 * Token usage breakdown từ provider (nếu có).
 */
export interface TokenUsageBreakdown {
  /** Input/prompt tokens */
  inputTokens?: number;
  /** Output/completion tokens */
  outputTokens?: number;
  /** Total tokens */
  totalTokens: number;
  /** Provider đã trả usage thực hay estimated */
  isEstimated?: boolean;
}

/**
 * Usage record của một agent instance trong workflow.
 * Lưu token/message totals theo workflow và agent.
 */
export interface AgentUsage {
  /** Agent instance ID */
  agentInstanceId: string;
  /** Workflow ID */
  workflowId: string;
  /** Total messages sent */
  messageCount: number;
  /** Total token usage (sum of all messages) */
  tokenCount: number;
  /** Token breakdown (nếu provider cung cấp) */
  tokenBreakdown?: TokenUsageBreakdown;
  /** Timestamp khi usage được tạo (milliseconds) */
  createdAt: number;
  /** Timestamp khi usage được cập nhật lần cuối (milliseconds) */
  updatedAt: number;
}

/**
 * Usage event từ conversation — cập nhật token/message count.
 */
export interface AgentUsageEvent {
  /** Agent instance ID */
  agentInstanceId: string;
  /** Workflow ID */
  workflowId: string;
  /** Message ID (để dedupe) */
  messageId: string;
  /** Token count của message này */
  tokenCount: number;
  /** Token breakdown (optional) */
  tokenBreakdown?: TokenUsageBreakdown;
  /** Timestamp (milliseconds) */
  timestamp: number;
}