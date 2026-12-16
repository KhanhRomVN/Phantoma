/**
 * ------------------------------------------------------------------
 * useWorkflowRuntime Hook
 * ------------------------------------------------------------------
 * Hook để truy cập workflow runtime state và actions cho một workflow.
 * Selector theo workflowId với shallow compare để tránh re-render vô hạn.
 * ------------------------------------------------------------------
 */

import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useWorkflowRuntimeStore } from '../stores/workflow.store';
import { useAgentRuntime } from '../context/AgentRuntimeContext';
import { createAgent, removeAgent, getAgent } from '../services/workflow_runtime.service';

/**
 * Hook trả về workflow runtime state và actions cho workflow hiện tại.
 * @returns Workflow state và actions
 */
export const useWorkflowRuntime = () => {
  const context = useAgentRuntime();
  const workflowId = context?.workflowId;

  if (!workflowId) {
    throw new Error('useWorkflowRuntime must be used within AgentRuntimeProvider');
  }

  // Select agents và workflow cho workflowId này (selector riêng để tránh re-render loop)
  const allAgents = useWorkflowRuntimeStore(useShallow((state) => Array.from(state.agents.values())));
  const workflow = useWorkflowRuntimeStore((state) => state.workflows.get(workflowId));

  const agents = useMemo(() => allAgents.filter((a) => a.workflowId === workflowId), [allAgents, workflowId]);

  return {
    workflowId,
    agents,
    workflow,
    createAgent,
    removeAgent,
    getAgent,
  };
};