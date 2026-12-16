/**
 * ------------------------------------------------------------------
 * useWorkflowInbox Hook
 * ------------------------------------------------------------------
 * Hook xử lý inbox messages cho một agent.
 * Flow: claim → gửi Chat → Chat OK → confirmDelivered → acknowledgeInbox
 * Lỗi → failInbox. Cleanup: releaseInbox cho items còn 'delivering'.
 * ------------------------------------------------------------------
 */

import { useEffect, useMemo, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useWorkflowRuntimeStore } from '../stores/workflow.store';
import { useAgentRuntime } from '../context/AgentRuntimeContext';
import { makeAgentKey } from '../types/agent_instance.types';
import {
  claimNextInbox,
  confirmDelivered,
  acknowledgeInbox,
  failInbox,
  releaseInbox,
} from '../services/agent_message.service';

/**
 * Hook trả về inbox state và actions cho agent hiện tại.
 * @returns Inbox items và actions
 */
export const useWorkflowInbox = () => {
  const context = useAgentRuntime();
  const workflowId = context?.workflowId;
  const agentLocalId = context?.agentLocalId;

  const agentKey = useMemo(
    () => (workflowId && agentLocalId ? makeAgentKey(workflowId, agentLocalId) : null),
    [workflowId, agentLocalId],
  );

  // Select inbox items cho agent này
  const inboxItems = useWorkflowRuntimeStore(
    useShallow((state) => (agentKey ? state.inbox.filter((item) => item.to === agentKey) : [])),
  );

  // Ref để giữ danh sách inbox mới nhất cho cleanup
  const inboxItemsRef = useRef(inboxItems);
  inboxItemsRef.current = inboxItems;

  // Cleanup effect: release items còn 'delivering' khi unmount (không chạy khi inbox đổi)
  useEffect(() => {
    if (!agentKey) return;
    return () => {
      const deliveringItems = inboxItemsRef.current.filter(
        (item) => item.deliveryState === 'delivering',
      );
      for (const item of deliveringItems) {
        releaseInbox(item.id);
      }
    };
  }, [agentKey]);

  // Warn nếu thiếu context (một lần)
  useEffect(() => {
    if (!workflowId || !agentLocalId) {
      console.warn('[useWorkflowInbox] Must be used within AgentRuntimeProvider with agentLocalId');
    }
  }, [workflowId, agentLocalId]);

  // Pending messages (queued hoặc delivering)
  const pendingMessages = useMemo(
    () =>
      inboxItems.filter(
        (item) => item.deliveryState === 'queued' || item.deliveryState === 'delivering',
      ),
    [inboxItems],
  );

  /**
   * Claim message kế tiếp từ inbox.
   * @returns Inbox item hoặc null
   */
  const processNext = () => {
    if (!workflowId || !agentLocalId) return null;
    return claimNextInbox(workflowId, agentLocalId);
  };

  /**
   * Acknowledge message đã xử lý xong.
   * @param itemId - Inbox item ID
   */
  const acknowledge = (itemId: string) => {
    acknowledgeInbox(itemId);
  };

  return {
    pendingMessages,
    processNext,
    acknowledge,
    confirmDelivered,
    failInbox,
  };
};