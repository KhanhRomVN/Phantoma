/**
 * ------------------------------------------------------------------
 * Agent Message Service
 * ------------------------------------------------------------------
 * Façade cho message/inbox operations — gửi messages, claim/confirm inbox.
 * Validate sender/targets và delivery state trước khi lưu.
 * ------------------------------------------------------------------
 */
import { useWorkflowRuntimeStore } from '../stores/workflow.store';
import { makeAgentKey } from '../types/agent_instance.types';
import type { WorkflowMessage, ParticipantSnapshot } from '../types/workflow_message.types';
import { USER_ID } from '../types/workflow_message.types';
import type { WorkflowInboxItem } from '../types/workflow_inbox.types';
import type { AgentRuntimeContextValue } from '../context/AgentRuntimeContext';

/**
 * Gửi message từ một agent/user tới agent khác trong workflow.
 * Validate sender/target tồn tại và target open trước khi gửi.
 * @param workflowId - Workflow ID
 * @param fromLocalId - Sender local ID (hoặc USER_ID)
 * @param toLocalId - Recipient local ID
 * @param content - Message content
 * @param conversationId - Conversation ID (optional)
 * @param host - Agent runtime context (để check isAgentOpen)
 * @throws Error if validation fails
 */
export const sendMessage = (
  workflowId: string,
  fromLocalId: string,
  toLocalId: string,
  content: string,
  conversationId: string | null,
  host?: AgentRuntimeContextValue,
): void => {
  const store = useWorkflowRuntimeStore.getState();

  // Validate: không tự gửi
  if (fromLocalId === toLocalId) {
    throw new Error('Cannot send message to self');
  }

  // Validate: sender tồn tại (nếu không phải user)
  const sender = fromLocalId === USER_ID ? null : store.getAgent(workflowId, fromLocalId);
  if (fromLocalId !== USER_ID && !sender) {
    throw new Error(`Sender agent '${fromLocalId}' not found in workflow '${workflowId}'`);
  }

  // Validate: target tồn tại trong cùng workflow
  const target = store.getAgent(workflowId, toLocalId);
  if (!target) {
    throw new Error(`Target agent '${toLocalId}' not found in workflow '${workflowId}'`);
  }

  // Validate: target phải open (nếu có host.isAgentOpen)
  if (host?.isAgentOpen && !host.isAgentOpen(toLocalId)) {
    throw new Error(`Target agent '${toLocalId}' is not open`);
  }

  const fromKey = fromLocalId === USER_ID ? USER_ID : makeAgentKey(workflowId, fromLocalId);
  const toKey = makeAgentKey(workflowId, toLocalId);

  // Tạo participant snapshots với providerId/modelId từ config
  const fromConfig = fromKey !== USER_ID ? store.getConfig(fromKey) : undefined;
  const fromInfo: ParticipantSnapshot | undefined = sender
    ? {
        name: sender.name,
        profile: sender.profile,
        color: sender.color,
        providerId: fromConfig?.providerId ?? undefined,
        modelId: fromConfig?.modelId ?? undefined,
      }
    : undefined;

  const toConfig = store.getConfig(toKey);
  const toInfo: ParticipantSnapshot = {
    name: target.name,
    profile: target.profile,
    color: target.color,
    providerId: toConfig?.providerId ?? undefined,
    modelId: toConfig?.modelId ?? undefined,
  };

  // Tạo message
  const now = new Date();
  const time = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
  const message: WorkflowMessage = {
    id: crypto.randomUUID(),
    workflowId,
    from: fromKey,
    to: toKey,
    content,
    time,
    timestamp: Date.now(),
    conversationId,
    fromInfo,
    toInfo,
  };

  store.addMessage(message);

  // Enqueue inbox item
  const inboxItem: WorkflowInboxItem = {
    id: crypto.randomUUID(),
    from: fromKey,
    to: toKey,
    content,
    workflowId,
    createdAt: Date.now(),
    deliveryState: 'queued',
  };

  store.enqueueInbox(inboxItem);
};

/**
 * Get tất cả messages trong một workflow.
 * @param workflowId - Workflow ID
 * @returns Array of workflow messages
 */
export const getMessages = (workflowId: string): WorkflowMessage[] => {
  return useWorkflowRuntimeStore.getState().getMessages(workflowId);
};

/**
 * Claim inbox item kế tiếp cho agent (queued → delivering).
 * @param workflowId - Workflow ID
 * @param localId - Agent local ID
 * @returns Updated inbox item hoặc null nếu không có
 */
export const claimNextInbox = (
  workflowId: string,
  localId: string,
): WorkflowInboxItem | null => {
  const store = useWorkflowRuntimeStore.getState();
  const agentKey = makeAgentKey(workflowId, localId);
  const items = store.getInboxForAgent(agentKey);
  const nextItem = items.find((item) => item.deliveryState === 'queued');
  if (!nextItem) return null;
  store.markDelivering(nextItem.id);
  // Trả item đã cập nhật với state mới
  return {
    ...nextItem,
    deliveryState: 'delivering',
    lastDeliveryAttempt: Date.now(),
  };
};

/**
 * Confirm inbox item đã delivered thành công (delivering → delivered).
 * @param itemId - Inbox item ID
 */
export const confirmDelivered = (itemId: string): void => {
  useWorkflowRuntimeStore.getState().markDelivered(itemId);
};

/**
 * Acknowledge inbox item đã xử lý xong (delivered → acknowledged).
 * @param itemId - Inbox item ID
 */
export const acknowledgeInbox = (itemId: string): void => {
  useWorkflowRuntimeStore.getState().acknowledge(itemId);
};

/**
 * Mark inbox item failed và retry hoặc permanent fail.
 * @param itemId - Inbox item ID
 * @param shouldRetry - Có retry không (mặc định true)
 */
export const failInbox = (itemId: string, shouldRetry: boolean = true): void => {
  useWorkflowRuntimeStore.getState().markFailed(itemId, shouldRetry);
};

/**
 * Release inbox item đang delivering về queued (không tăng retryCount).
 * Dùng khi component unmount trước khi confirm delivered.
 * @param itemId - Inbox item ID
 */
export const releaseInbox = (itemId: string): void => {
  useWorkflowRuntimeStore.getState().releaseDelivering(itemId);
};