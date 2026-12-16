/**
 * ------------------------------------------------------------------
 * Workflow Runtime Service
 * ------------------------------------------------------------------
 * Façade cho workflow operations — tạo/xóa agents, queries.
 * Public API nhận (workflowId, localId), không expose internal keys.
 * ------------------------------------------------------------------
 */

import { useWorkflowRuntimeStore } from '../stores/workflow.store';
import { makeAgentKey } from '../types/agent_instance.types';
import type { AgentInstance } from '../types/agent_instance.types';
import type { AgentProfileRef } from '../types/agent_profile.types';

/**
 * Tạo agent instance mới trong workflow.
 * @param workflowId - Workflow ID
 * @param localId - Local ID (LLM-assigned, e.g. 'planner')
 * @param profile - Agent profile reference
 * @param name - Display name
 * @param title - Display title/role label
 * @param color - Agent color (optional, defaults to '#A78BFA')
 * @returns Created agent instance
 * @throws Error if agent already exists
 */
export const createAgent = (
  workflowId: string,
  localId: string,
  profile: AgentProfileRef,
  name: string,
  title: string,
  color?: string,
): AgentInstance => {
  // Check agent đã tồn tại
  const existing = useWorkflowRuntimeStore.getState().getAgent(workflowId, localId);
  if (existing) {
    throw new Error(`Agent '${localId}' already exists in workflow '${workflowId}'`);
  }

  const key = makeAgentKey(workflowId, localId);
  const instance: AgentInstance = {
    id: key,
    localId,
    name,
    title,
    profile,
    color: color ?? '#A78BFA',
    conversationId: null,
    workflowId,
    createdAt: Date.now(),
    state: 'active',
  };
  useWorkflowRuntimeStore.getState().addAgent(instance);
  return instance;
};

/**
 * Xóa agent instance khỏi workflow.
 * @param workflowId - Workflow ID
 * @param localId - Local ID
 * @param getAgentProfile - Function to get agent profile definition (bắt buộc để check protected)
 * @throws Error if trying to delete protected agent
 */
export const removeAgent = (
  workflowId: string,
  localId: string,
  getAgentProfile: (ref: AgentProfileRef) => { protected?: boolean } | undefined,
): void => {
  const agent = useWorkflowRuntimeStore.getState().getAgent(workflowId, localId);
  if (!agent) return;

  // Chặn xóa protected agent (e.g. orchestrator)
  const profile = getAgentProfile(agent.profile);
  if (profile?.protected) {
    throw new Error(`Cannot remove protected agent '${localId}'`);
  }

  useWorkflowRuntimeStore.getState().removeAgent(workflowId, localId);
};

/**
 * List tất cả agents trong một workflow.
 * @param workflowId - Workflow ID
 * @returns Array of agent instances
 */
export const listAgents = (workflowId: string): AgentInstance[] => {
  return useWorkflowRuntimeStore.getState().listAgentsByWorkflow(workflowId);
};

/**
 * Get agent instance by workflowId và localId.
 * @param workflowId - Workflow ID
 * @param localId - Local ID
 * @returns Agent instance hoặc undefined
 */
export const getAgent = (workflowId: string, localId: string): AgentInstance | undefined => {
  return useWorkflowRuntimeStore.getState().getAgent(workflowId, localId);
};