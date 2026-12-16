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
 * - agentLocalId: active agent local ID (null = user/orchestrator view)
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
  /**
   * Active agent local ID (null = user/orchestrator view).
   * This is the LLM-assigned ID used in tools/UI, NOT the internal key.
   */
  agentLocalId: string | null;
  /** Module owning this workflow (e.g. 'code'). */
  moduleId: string;

  // Host callbacks (optional)
  /**
   * Open agent tab.
   * @param localId - Agent local ID (LLM-assigned, e.g. 'planner')
   * @param title - Display title for the tab
   * @returns true if opened successfully
   */
  openAgent?: (localId: string, title: string) => Promise<boolean>;
  /**
   * Close agent tab.
   * @param localId - Agent local ID
   */
  closeAgent?: (localId: string) => Promise<void>;
  /**
   * Check if agent tab is open.
   * @param localId - Agent local ID
   */
  isAgentOpen?: (localId: string) => boolean;
  /** Resolve workflow scope (e.g. 'code:<worktreeId>'). */
  resolveWorkflowScope?: (workflowId: string) => string | null;
  /**
   * Get tool permission policy for agent.
   * @param localId - Agent local ID
   * @param toolName - Tool name
   */
  getToolPolicy?: (localId: string, toolName: string) => ToolPolicy;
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