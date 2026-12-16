/**
 * ------------------------------------------------------------------
 * Workflow Message Types
 * ------------------------------------------------------------------
 * Tin nhắn giữa user và agents trong một workflow.
 * Giữ participant snapshots để history vẫn đọc được sau khi
 * agent instance bị xóa.
 * ------------------------------------------------------------------
 */

import type { AgentProfileRef } from './agent_profile.types';

/** User participant ID constant */
export const USER_ID = 'user';

/**
 * Snapshot của một participant tại thời điểm message được tạo.
 * Giữ display info để history không mất tên/màu sau khi agent bị xóa.
 */
export interface ParticipantSnapshot {
  /** Display name */
  name: string;
  /** Agent profile reference (nếu là agent) */
  profile?: AgentProfileRef;
  /** Màu đại diện (hex color) */
  color?: string;
  /** Provider ID nếu message có model context */
  providerId?: string;
  /** Model ID nếu message có model context */
  modelId?: string;
}

/**
 * Message giữa user/orchestrator/agent instances trong workflow.
 * Workflow message có sender/recipient refs và participant snapshots.
 */
export interface WorkflowMessage {
  /** Unique message ID */
  id: string;
  /** Workflow ID mà message này thuộc về */
  workflowId: string;
  /** Sender ID (user ID hoặc agent instance ID) */
  from: string;
  /** Recipient ID (user ID hoặc agent instance ID) */
  to: string;
  /** Message content */
  content: string;
  /** Display time string (formatted) */
  time: string;
  /** Unix timestamp (milliseconds) */
  timestamp: number;
  /** Conversation ID của orchestrator/recipient (optional) */
  conversationId?: string | null;
  /** Snapshot của sender tại thời điểm gửi */
  fromInfo?: ParticipantSnapshot;
  /** Snapshot của recipient tại thời điểm gửi */
  toInfo?: ParticipantSnapshot;
}