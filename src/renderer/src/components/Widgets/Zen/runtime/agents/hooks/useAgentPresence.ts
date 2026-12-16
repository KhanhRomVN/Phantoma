/**
 * ------------------------------------------------------------------
 * useAgentPresence Hook
 * ------------------------------------------------------------------
 * Đăng ký/gỡ agent presence khi component mount/unmount.
 * Presence runtime-only (không persist) và tách khỏi execution state.
 * ------------------------------------------------------------------
 */

import { useEffect } from 'react';
import { useAgentRuntime } from '../context/AgentRuntimeContext';
import { makeAgentKey } from '../types/agent_instance.types';

/**
 * Agent presence state (runtime-only, không persist).
 */
export interface AgentPresence {
  workflowId: string;
  agentLocalId: string;
  isOpen: boolean;
  lastSeen: number;
  refCount: number;
}

// In-memory presence map (không lưu vào store)
const presenceMap = new Map<string, AgentPresence>();

/**
 * Get presence cho một agent.
 * @param workflowId - Workflow ID
 * @param agentLocalId - Agent local ID
 */
export const getAgentPresence = (
  workflowId: string,
  agentLocalId: string,
): AgentPresence | undefined => {
  const key = makeAgentKey(workflowId, agentLocalId);
  return presenceMap.get(key);
};

/**
 * List tất cả presences trong một workflow.
 * @param workflowId - Workflow ID
 */
export const listWorkflowPresences = (workflowId: string): AgentPresence[] => {
  return Array.from(presenceMap.values()).filter((p) => p.workflowId === workflowId);
};

/**
 * Hook đăng ký agent presence khi component mount.
 * Tự động cleanup khi unmount. Dùng refCount để chỉ set isOpen=false khi về 0.
 */
export const useAgentPresence = () => {
  const context = useAgentRuntime();
  const workflowId = context?.workflowId;
  const agentLocalId = context?.agentLocalId;

  useEffect(() => {
    if (!workflowId || !agentLocalId) return;

    const key = makeAgentKey(workflowId, agentLocalId);
    const existing = presenceMap.get(key);

    if (existing) {
      // Tăng refCount
      presenceMap.set(key, { ...existing, refCount: existing.refCount + 1, isOpen: true });
    } else {
      // Tạo mới
      const presence: AgentPresence = {
        workflowId,
        agentLocalId,
        isOpen: true,
        lastSeen: Date.now(),
        refCount: 1,
      };
      presenceMap.set(key, presence);
    }

    // Cleanup khi unmount
    return () => {
      const current = presenceMap.get(key);
      if (!current) return;

      const newRefCount = current.refCount - 1;
      if (newRefCount <= 0) {
        // Xóa entry khi về 0
        presenceMap.delete(key);
      } else {
        // Giảm refCount, giữ isOpen=true nếu còn tab khác
        presenceMap.set(key, { ...current, refCount: newRefCount, lastSeen: Date.now() });
      }
    };
  }, [workflowId, agentLocalId]);
};