import { useCallback, useMemo } from 'react';

import {
  EMPTY_AGENT_CONFIG,
  isAgentInCurrentWorkflow,
  useWorkflowStore,
} from '../../stores/workflow.store';
import { ORCHESTRATOR_AGENT, USER_ID } from '../../types/agent/agents.types';
import type { WorkflowAgentId } from '../../types/agent/workflow_agent.types';
import { FOCUS_AGENT_PANEL_EVENT } from '../../constants/agents.constants';
import { useAgentScope } from '../../contexts/agent-scope.context';
import { getAgentFavicon } from '../../../../shared/utils/agent-favicon';

export interface WorkflowAgentInfo {
  name: string;
  color?: string;
  providerId?: string;
  modelId?: string;
  email?: string;
  faviconUrl?: string;
}

export interface AgentActivity {
  state: 'idle' | 'waiting' | 'generating' | 'tool' | 'approval';
  label: string;
}

export interface WorkflowAgentSync {
  activity?: Record<string, AgentActivity>;
  agentId: string;
  agentType?: WorkflowAgentId;
  model: any;
  account: any;
  accountAgents?: Record<string, string[]>;
  setModel: (model: any) => void;
  setAccount: (account: any) => void;
  inbox?: { from: string; content: string }[];
  /** Remove the oldest inbox item once it has been handed to the chat. */
  shiftInbox?: () => void;
  /** Called when the user types and sends a message in this Zen tab (mirrors it into the workflow conversation). */
  notifyUserMessage?: (content: string) => void;
  /** Directory of workflow agents (keyed by agent id) so Zen can render messages exchanged between agents without knowing the host module's store. */
  agents?: Record<string, WorkflowAgentInfo>;
  /** Focus the panel/tab of another agent. */
  focusAgent?: (agentId: string) => void;
  /** Sub-agents of the current workflow. */
  subAgents?: { id: string; type: string }[];
  /** Close a sub-agent and notify the orchestrator. */
  removeAgent?: (agentId: string) => void;
}

const toAgentInfo = (
  name: string,
  color: string | undefined,
  config: { model?: any; account?: any } | undefined,
  fallback?: { providerId?: string; modelId?: string },
): WorkflowAgentInfo => {
  const providerId = config?.model?.providerId ?? config?.model?.provider_id ?? fallback?.providerId;
  const modelId = config?.model?.modelId ?? config?.model?.id ?? fallback?.modelId;
  return {
    name,
    color,
    providerId,
    modelId,
    email: config?.account?.email ?? config?.account?.accountId ?? config?.account?.id,
    faviconUrl: getAgentFavicon(providerId),
  };
};

export function closeWorkflowAgent(agentId: string): void {
  if (agentId === ORCHESTRATOR_AGENT.id) return;
  const store = useWorkflowStore.getState();
  const agent = store.getAgent(agentId);
  if (!agent) return;
  store.deliver(
    agentId,
    ORCHESTRATOR_AGENT.id,
    `[SYSTEM NOTICE] The user closed the Zen tab of ${agent.type} agent '${agent.name}' (id: ${agentId}). The agent has been removed: any work it was doing is cancelled and any reply from it will not arrive. Create it again with create_agent if you still need it.`,
  );
  store.removeAgent(agentId);
}

export const useAccountAgents = (): Record<string, string[]> => {
  const allConfigs = useWorkflowStore((s) => s.configs);
  const allAgents = useWorkflowStore((s) => s.agents);
  return useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const agent of allAgents) {
      const acc = allConfigs[agent.id]?.account;
      const accId = acc?.id ?? acc?.accountId ?? acc?.account_id;
      if (!accId) continue;
      (map[accId] ??= []).push(agent.type);
    }
    return map;
  }, [allConfigs, allAgents]);
};

const focusAgent = (agentId: string) => {
  window.dispatchEvent(new CustomEvent(FOCUS_AGENT_PANEL_EVENT, { detail: { agentId } }));
};

export const useWorkflowAgentSync = (): WorkflowAgentSync | null => {
  const agentId = useAgentScope().agentId ?? undefined;
  const config = useWorkflowStore(
    (s) => (agentId ? s.configs[agentId] : undefined) ?? EMPTY_AGENT_CONFIG,
  );
  const allConfigs = useWorkflowStore((s) => s.configs);
  const allAgents = useWorkflowStore((s) => s.agents);
  const allMessages = useWorkflowStore((s) => s.messages);
  const activity = useWorkflowStore((s) => s.activity);
  const inbox = useWorkflowStore((s) => (agentId ? s.inbox[agentId] : undefined));

  const accountAgents = useAccountAgents();

  const agents = useMemo(() => {
    const map: Record<string, WorkflowAgentInfo> = {};
    for (const m of allMessages) {
      if (m.fromInfo) {
        map[m.from] = toAgentInfo(m.fromInfo.name, m.fromInfo.color, undefined, m.fromInfo);
      }
    }
    for (const agent of allAgents) {
      map[agent.id] = toAgentInfo(agent.name, agent.color, allConfigs[agent.id]);
    }
    return map;
  }, [allMessages, allAgents, allConfigs]);

  const model = useMemo(() => {
    const m = config.model;
    if (!m || m.id) return m;
    const id = m.modelId ?? m.model_id;
    return id ? { ...m, id, name: m.name ?? id } : m;
  }, [config.model]);

  const account = useMemo(() => {
    const a = config.account;
    if (!a || a.id) return a;
    const id = a.accountId ?? a.account_id;
    return id ? { ...a, id } : a;
  }, [config.account]);

  const shiftInbox = useCallback(() => {
    if (agentId) useWorkflowStore.getState().shiftInbox(agentId);
  }, [agentId]);

  const setModel = useCallback(
    (next: any) => {
      if (agentId) useWorkflowStore.getState().setModel(agentId, next);
    },
    [agentId],
  );

  const setAccount = useCallback(
    (next: any) => {
      if (agentId) useWorkflowStore.getState().setAccount(agentId, next);
    },
    [agentId],
  );

  const notifyUserMessage = useCallback(
    (content: string) => {
      if (!agentId) return;
      const store = useWorkflowStore.getState();
      if (agentId !== ORCHESTRATOR_AGENT.id) {
        store.deliver(agentId, ORCHESTRATOR_AGENT.id, content);
        return;
      }
      const now = new Date();
      const time = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
      store.addMessage({ from: USER_ID, to: ORCHESTRATOR_AGENT.id, content, time });
    },
    [agentId],
  );

  const value = useMemo<WorkflowAgentSync | null>(
    () =>
      agentId
        ? {
            agentId,
            agentType: allAgents.find((a) => a.id === agentId)?.type as WorkflowAgentId | undefined,
            model,
            account,
            accountAgents,
            setModel,
            setAccount,
            inbox,
            shiftInbox,
            notifyUserMessage,
            agents,
            focusAgent,
            removeAgent: closeWorkflowAgent,
            subAgents: allAgents.filter(
              (a) => a.id !== ORCHESTRATOR_AGENT.id && isAgentInCurrentWorkflow(a),
            ),
            activity,
          }
        : null,
    [
      agentId,
      allAgents,
      model,
      account,
      accountAgents,
      setModel,
      setAccount,
      inbox,
      shiftInbox,
      notifyUserMessage,
      agents,
      activity,
    ],
  );

  return value;
};
