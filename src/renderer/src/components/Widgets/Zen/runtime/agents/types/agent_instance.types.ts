/**
 * ------------------------------------------------------------------
 * Agent Instance Types
 * ------------------------------------------------------------------
 * Định nghĩa runtime agent instance — một agent cụ thể được tạo
 * trong một workflow. Instance có lifecycle, conversation, và
 * configuration riêng.
 * ------------------------------------------------------------------
 */

import type { AgentProfileRef } from './agent_profile.types';

/**
 * Runtime agent instance trong một workflow.
 * Mỗi instance là một agent cụ thể với identity, profile reference,
 * chat conversation và lifecycle state.
 */
export interface AgentInstance {
  /** Unique instance ID (generated) */
  id: string;
  /** Display name (có thể khác với profile displayName) */
  name: string;
  /** Display title/role label */
  title: string;
  /** Reference tới agent profile definition */
  profile: AgentProfileRef;
  /** Màu đại diện (hex color) */
  color: string;
  /** ID của conversation Zen chat tab này sở hữu */
  conversationId: string | null;
  /** ID của workflow mà instance này thuộc về */
  workflowId: string;
  /** Timestamp khi instance được tạo */
  createdAt: number;
  /** Lifecycle state: 'active' | 'idle' | 'removed' */
  state?: 'active' | 'idle' | 'removed';
}