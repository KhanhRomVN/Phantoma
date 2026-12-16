/**
 * ------------------------------------------------------------------
 * Workflow Runtime Store
 * ------------------------------------------------------------------
 * Zustand store quản lý multi-agent workflow runtime:
 * workflows, agent instances, configs, messages và inbox.
 *
 * Ownership: Zen Runtime (không phụ thuộc Code module)
 * Persistence: configs, agents, messages, workflows (inbox runtime-only)
 * ------------------------------------------------------------------
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Workflow } from '../types/workflow.types';
import type { AgentInstance } from '../types/agent_instance.types';
import type { WorkflowMessage } from '../types/workflow_message.types';
import type { WorkflowInboxItem } from '../types/workflow_inbox.types';
import type { AgentActivity } from '../types/agent_activity.types';
import type { AgentUsage } from '../types/agent_usage.types';
import { SCHEMA_VERSION } from '../services/workflow_persistence.service';

/**
 * Agent configuration — model/account references cho một agent instance.
 * Chỉ lưu IDs/references, không lưu raw credentials.
 */
export interface AgentConfig {
  agentInstanceId: string;
  providerId?: string | null;
  modelId?: string | null;
  accountId?: string | null;
}

/**
 * Workflow runtime state interface.
 */
export interface WorkflowRuntimeState {
  // Core workflow data
  workflows: Map<string, Workflow>;
  agents: Map<string, AgentInstance>;
  configs: Map<string, AgentConfig>;
  messages: Map<string, WorkflowMessage[]>; // key = workflowId

  // Runtime queues (not persisted)
  inbox: WorkflowInboxItem[];
  activity: Map<string, AgentActivity>; // key = agentInstanceId
  usage: Map<string, AgentUsage>; // key = agentInstanceId

  // Workflow actions
  createWorkflow: (workflow: Workflow) => void;
  getWorkflow: (workflowId: string) => Workflow | undefined;
  updateWorkflow: (workflowId: string, updates: Partial<Workflow>) => void;

  // Agent instance actions
  addAgent: (agent: AgentInstance) => void;
  removeAgent: (agentInstanceId: string) => void;
  getAgent: (agentInstanceId: string) => AgentInstance | undefined;
  listAgentsByWorkflow: (workflowId: string) => AgentInstance[];

  // Config actions
  setModel: (agentInstanceId: string, providerId: string, modelId: string) => void;
  setAccount: (agentInstanceId: string, accountId: string) => void;
  getConfig: (agentInstanceId: string) => AgentConfig | undefined;

  // Message actions
  addMessage: (message: WorkflowMessage) => void;
  getMessages: (workflowId: string) => WorkflowMessage[];
  clearMessages: (workflowId: string) => void;

  // Inbox actions
  enqueueInbox: (item: WorkflowInboxItem) => void;
  markDelivered: (itemId: string) => void;
  acknowledge: (itemId: string) => void;
  getInboxForAgent: (agentInstanceId: string) => WorkflowInboxItem[];
  shiftInbox: (agentInstanceId: string) => void;

  // Activity actions
  setActivity: (activity: AgentActivity) => void;
  getActivity: (agentInstanceId: string) => AgentActivity | undefined;
  clearActivity: (agentInstanceId: string) => void;

  // Usage actions
  updateUsage: (usage: AgentUsage) => void;
  getUsage: (agentInstanceId: string) => AgentUsage | undefined;
  getUsageByWorkflow: (workflowId: string) => AgentUsage[];
}

/**
 * Workflow runtime store.
 * Persist: workflows, agents, configs, messages (NOT inbox, activity, usage).
 */
export const useWorkflowRuntimeStore = create<WorkflowRuntimeState>()(
  persist(
    (set, get) => ({
      workflows: new Map(),
      agents: new Map(),
      configs: new Map(),
      messages: new Map(),
      inbox: [],
      activity: new Map(),
      usage: new Map(),

      // Workflow actions
      createWorkflow: (workflow) =>
        set((s) => {
          const workflows = new Map(s.workflows);
          workflows.set(workflow.id, workflow);
          return { workflows };
        }),

      getWorkflow: (workflowId) => get().workflows.get(workflowId),

      updateWorkflow: (workflowId, updates) =>
        set((s) => {
          const workflow = s.workflows.get(workflowId);
          if (!workflow) return s;
          const workflows = new Map(s.workflows);
          workflows.set(workflowId, { ...workflow, ...updates, updatedAt: Date.now() });
          return { workflows };
        }),

      // Agent instance actions
      addAgent: (agent) =>
        set((s) => {
          const agents = new Map(s.agents);
          agents.set(agent.id, agent);
          return { agents };
        }),

      removeAgent: (agentInstanceId) =>
        set((s) => {
          const agents = new Map(s.agents);
          agents.delete(agentInstanceId);
          const configs = new Map(s.configs);
          configs.delete(agentInstanceId);
          const activity = new Map(s.activity);
          activity.delete(agentInstanceId);
          const usage = new Map(s.usage);
          usage.delete(agentInstanceId);
          const inbox = s.inbox.filter((item) => item.to !== agentInstanceId);
          return { agents, configs, activity, usage, inbox };
        }),

      getAgent: (agentInstanceId) => get().agents.get(agentInstanceId),

      listAgentsByWorkflow: (workflowId) =>
        Array.from(get().agents.values()).filter((a) => a.workflowId === workflowId),

      // Config actions
      setModel: (agentInstanceId, providerId, modelId) =>
        set((s) => {
          const configs = new Map(s.configs);
          const existing = configs.get(agentInstanceId);
          configs.set(agentInstanceId, {
            ...existing,
            agentInstanceId,
            providerId,
            modelId,
          });
          return { configs };
        }),

      setAccount: (agentInstanceId, accountId) =>
        set((s) => {
          const configs = new Map(s.configs);
          const existing = configs.get(agentInstanceId);
          configs.set(agentInstanceId, {
            ...existing,
            agentInstanceId,
            accountId,
          });
          return { configs };
        }),

      getConfig: (agentInstanceId) => get().configs.get(agentInstanceId),

      // Message actions
      addMessage: (message) =>
        set((s) => {
          const messages = new Map(s.messages);
          const workflowMessages = messages.get(message.workflowId) ?? [];
          messages.set(message.workflowId, [...workflowMessages, message]);
          return { messages };
        }),

      getMessages: (workflowId) => get().messages.get(workflowId) ?? [],

      clearMessages: (workflowId) =>
        set((s) => {
          const messages = new Map(s.messages);
          messages.delete(workflowId);
          return { messages };
        }),

      // Inbox actions
      enqueueInbox: (item) =>
        set((s) => ({
          inbox: [...s.inbox, item],
        })),

      markDelivered: (itemId) =>
        set((s) => ({
          inbox: s.inbox.map((item) =>
            item.id === itemId ? { ...item, deliveryState: 'delivered' as const } : item,
          ),
        })),

      acknowledge: (itemId) =>
        set((s) => ({
          inbox: s.inbox.map((item) =>
            item.id === itemId && item.deliveryState === 'delivered'
              ? { ...item, deliveryState: 'acknowledged' as const }
              : item,
          ),
        })),

      getInboxForAgent: (agentInstanceId) =>
        get().inbox.filter((item) => item.to === agentInstanceId),

      shiftInbox: (agentInstanceId) =>
        set((s) => ({
          inbox: s.inbox.filter(
            (item) => item.to !== agentInstanceId || item.deliveryState !== 'acknowledged',
          ),
        })),

      // Activity actions
      setActivity: (activity) =>
        set((s) => {
          const activityMap = new Map(s.activity);
          activityMap.set(activity.agentInstanceId, activity);
          return { activity: activityMap };
        }),

      getActivity: (agentInstanceId) => get().activity.get(agentInstanceId),

      clearActivity: (agentInstanceId) =>
        set((s) => {
          const activity = new Map(s.activity);
          activity.delete(agentInstanceId);
          return { activity };
        }),

      // Usage actions
      updateUsage: (usage) =>
        set((s) => {
          const usageMap = new Map(s.usage);
          usageMap.set(usage.agentInstanceId, usage);
          return { usage: usageMap };
        }),

      getUsage: (agentInstanceId) => get().usage.get(agentInstanceId),

      getUsageByWorkflow: (workflowId) =>
        Array.from(get().usage.values()).filter((u) => u.workflowId === workflowId),
    }),
    {
      name: 'phantoma-zen-runtime',
      version: SCHEMA_VERSION,
      partialize: (state) => ({
        workflows: Array.from(state.workflows.entries()),
        agents: Array.from(state.agents.entries()),
        configs: Array.from(state.configs.entries()),
        messages: Array.from(state.messages.entries()),
      }),
      merge: (persisted: unknown, current) => {
        const data = persisted as {
          workflows?: Array<[string, Workflow]>;
          agents?: Array<[string, AgentInstance]>;
          configs?: Array<[string, AgentConfig]>;
          messages?: Array<[string, WorkflowMessage[]]>;
        } | null;
        const workflows = new Map(data?.workflows ?? []);
        const agents = new Map(data?.agents ?? []);
        const configs = new Map(data?.configs ?? []);
        const messages = new Map(data?.messages ?? []);
        return {
          ...current,
          workflows,
          agents,
          configs,
          messages,
        };
      },
    },
  ),
);