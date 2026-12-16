/**
 * ------------------------------------------------------------------
 * Workflow Inbox Types
 * ------------------------------------------------------------------
 * Inbox items — tin nhắn đang chờ delivery tới một agent instance.
 * Có delivery state và acknowledgement để không mất hoặc gửi trùng.
 * ------------------------------------------------------------------
 */

/**
 * Delivery state của một inbox item.
 */
export type InboxDeliveryState = 'queued' | 'delivering' | 'delivered' | 'acknowledged' | 'failed';

/**
 * Inbox item đang chờ delivery tới agent instance.
 * Item có ID và delivery state để hỗ trợ idempotency và retry.
 */
export interface WorkflowInboxItem {
  /** Unique item ID (generated) */
  id: string;
  /** Sender instance ID hoặc 'user' */
  from: string;
  /** Recipient agent instance ID */
  to: string;
  /** Message content */
  content: string;
  /** Workflow ID */
  workflowId: string;
  /** Unix timestamp khi item được tạo (milliseconds) */
  createdAt: number;
  /** Delivery state */
  deliveryState: InboxDeliveryState;
  /** Số lần retry (nếu failed) */
  retryCount?: number;
  /** Timestamp của lần delivery cuối (milliseconds) */
  lastDeliveryAttempt?: number;
}