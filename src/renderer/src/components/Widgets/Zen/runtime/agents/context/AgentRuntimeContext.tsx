/**
 * ------------------------------------------------------------------
 * Agent Runtime Context
 * ------------------------------------------------------------------
 * React context providing workflow runtime access to Zen components.
 * Replaces legacy WorkflowAgentContext and MultiAgentContext with
 * a unified interface for multi-agent coordination.
 *
 * Context interface:
 * - workflowId: current workflow ID
 * - agentInstanceId: active agent instance (null = user/orchestrator view)
 * - moduleId: owning module (e.g. 'code')
 * - Host callbacks (optional):
 *   - openAgent: open agent tab
 *   - focusAgent: focus existing agent tab
 *   - resolveWorkflowScope: resolve scope for workflow (e.g. 'code:<worktreeId>')
 *   - getToolPolicy: get tool permission for agent
 *
 * Provider: AgentRuntimeProvider
 * Hook: useAgentRuntime()
 * ------------------------------------------------------------------
 */

import React, { createContext, useContext, type ReactNode } from 'react';

/**
 * Tool permission policy.
 */
export type ToolPolicy = 'allow' | 'confirm' | 'deny';

/**
 * Agent runtime context interface.
 */
export interface AgentRuntimeContextValue {
  /** Current workflow ID. */
  workflowId: string;
  /** Active agent instance ID (null = user/orchestrator view). */
  agentInstanceId: string | null;
  /** Module owning this workflow (e.g. 'code'). */
  moduleId: string;

  // Host callbacks (optional)
  /** Open agent tab. */
  openAgent?: (agentInstanceId: string) => void;
  /** Focus existing agent tab. */
  focusAgent?: (agentInstanceId: string) => void;
  /** Resolve workflow scope (e.g. 'code:<worktreeId>'). */
  resolveWorkflowScope?: (workflowId: string) => string | null;
  /** Get tool permission policy for agent. */
  getToolPolicy?: (agentInstanceId: string, toolName: string) => ToolPolicy;
}

/**
 * Agent runtime context.
 */
const AgentRuntimeContext = createContext<AgentRuntimeContextValue | null>(null);

/**
 * Agent runtime provider props.
 */
export interface AgentRuntimeProviderProps {
  value: AgentRuntimeContextValue;
  children: ReactNode;
}

/**
 * Agent runtime provider component.
 */
export const AgentRuntimeProvider: React.FC<AgentRuntimeProviderProps> = ({ value, children }) => {
  return <AgentRuntimeContext.Provider value={value}>{children}</AgentRuntimeContext.Provider>;
};

/**
 * Hook to access agent runtime context.
 * Returns null if not inside AgentRuntimeProvider.
 */
export const useAgentRuntime = (): AgentRuntimeContextValue | null => {
  return useContext(AgentRuntimeContext);
};