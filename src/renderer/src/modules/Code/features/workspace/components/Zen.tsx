// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import { memo, useCallback, useEffect, useMemo, useState } from 'react';

// ── Components ──
import { focusAgentPanel } from '../../../agent/services/agent-panel.service';
import { getAgentFavicon } from '../../../shared/constants/workspace-agents.constants';
import type { WorkflowAgentInfo } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Stores ──
import { useCodeStore } from '../../../shared/stores/code.store';
import { EMPTY_AGENT_CONFIG, useWorkflowStore } from '../../../agent/stores/workflow.store';

// ── Utils ──
import { AgentRootContext } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { AgentPanel } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { SettingsProvider } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { useAgentFeature } from '@renderer/modules/Code/shared/zen/zen-bridge';

import { DRAG_CANCEL_EVENT } from '@renderer/utils/drag-cancel';
import {
  AccountAgentsContext,
  WorkflowAgentContext,
  type WorkflowAgentSync,
} from '@renderer/modules/Code/shared/zen/zen-bridge';
import {
  MultiAgentContext,
  type MultiAgentControl,
} from '@renderer/modules/Code/shared/zen/zen-bridge';
import {
  MENTION_DRAG_TYPE,
  readDraggedItems,
  ZEN_MENTION_DROP_EVENT,
} from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Types ──
import { USER_ID } from '../../../shared/types/agents.types';

// ─── Functions ───────────────────────────────────────────────────────────────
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

// ─── Interfaces ──────────────────────────────────────────────────────────────
interface CodeAgentProps {
  multiAgent?: MultiAgentControl | null;
  initialConversationId?: string | null;
  onConversationChange?: (conversationId: string | null) => void;
  onTitleChange?: (title: string | null) => void;
  /** When set, this Zen tab is linked to a workflow agent and shares its model + account. */
  workflowAgentId?: string;
}

// ─── Component ───────────────────────────────────────────────────────────────
export const CodeAgent = memo(function CodeAgent({
  initialConversationId,
  onConversationChange,
  onTitleChange,
  workflowAgentId,
  multiAgent = null,
}: CodeAgentProps) {
  const currentProjectId = useCodeStore((s) => s.currentProjectId);
  const projectPath = useCodeStore(
    (s) => s.projects.find((p) => p.id === s.currentProjectId)?.path ?? null,
  );
  const projectName = useCodeStore(
    (s) => s.projects.find((p) => p.id === s.currentProjectId)?.name ?? null,
  );
  const explorerRoot = useCodeStore(
    (s) => s.projects.find((p) => p.id === s.currentProjectId)?.explorerRoot ?? null,
  );
  const [rootEl, setRootEl] = useState<HTMLElement | null>(null);
  const [isDropActive, setIsDropActive] = useState(false);

  useEffect(() => {
    if (!isDropActive) return;

    // ── Derived ──
    const reset = () => setIsDropActive(false);
    document.addEventListener('dragend', reset);
    document.addEventListener('drop', reset);
    document.addEventListener(DRAG_CANCEL_EVENT, reset);

    // ── Render ──
    return () => {
      document.removeEventListener('dragend', reset);
      document.removeEventListener('drop', reset);
      document.removeEventListener(DRAG_CANCEL_EVENT, reset);
    };
  }, [isDropActive]);
  const agentConfig = useWorkflowStore(
    (s) => (workflowAgentId ? s.configs[workflowAgentId] : undefined) ?? EMPTY_AGENT_CONFIG,
  );
  const agentType = useWorkflowStore((s) =>
    workflowAgentId ? s.agents.find((a) => a.id === workflowAgentId)?.type : undefined,
  );
  const allConfigs = useWorkflowStore((s) => s.configs);
  const allAgents = useWorkflowStore((s) => s.agents);
  const accountAgents = useMemo(() => {
    // ── Derived ──
    const map: Record<string, string[]> = {};
    for (const agent of allAgents) {
      const acc = allConfigs[agent.id]?.account;
      const accId = acc?.id ?? acc?.accountId ?? acc?.account_id;
      if (!accId) continue;
      (map[accId] ??= []).push(agent.type);
    }
    return map;
  }, [allConfigs, allAgents, workflowAgentId]);
  const inbox = useWorkflowStore((s) => (workflowAgentId ? s.inbox[workflowAgentId] : undefined));
  const shiftInbox = useCallback(() => {
    if (workflowAgentId) useWorkflowStore.getState().shiftInbox(workflowAgentId);
  }, [workflowAgentId]);
  const activity = useWorkflowStore((s) => s.activity);
  const setActivity = useCallback(
    (next: Parameters<NonNullable<WorkflowAgentSync['setActivity']>>[0]) => {
      if (workflowAgentId) useWorkflowStore.getState().setActivity(workflowAgentId, next);
    },
    [workflowAgentId],
  );
  const notifyUserMessage = useCallback(
    (content: string) => {
      if (!workflowAgentId) return;
      const store = useWorkflowStore.getState();
      if (workflowAgentId === 'orchestrator') {
        const now = new Date();
        const time = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
        store.addMessage({ from: USER_ID, to: 'orchestrator', content, time });
      } else {
        store.deliver(workflowAgentId, 'orchestrator', content);
      }
    },
    [workflowAgentId],
  );
  const setAgentModel = useWorkflowStore((s) => s.setModel);
  const setAgentAccount = useWorkflowStore((s) => s.setAccount);
  const setSyncModel = useCallback(
    (model: any) => {
      if (workflowAgentId) setAgentModel(workflowAgentId, model);
    },
    [workflowAgentId, setAgentModel],
  );
  const setSyncAccount = useCallback(
    (account: any) => {
      if (workflowAgentId) setAgentAccount(workflowAgentId, account);
    },
    [workflowAgentId, setAgentAccount],
  );
  const normalizedModel = useMemo(() => {
    const m = agentConfig.model;
    if (!m || m.id) return m;
    const id = m.modelId ?? m.model_id;
    return id ? { ...m, id, name: m.name ?? id } : m;
  }, [agentConfig.model]);
  const normalizedAccount = useMemo(() => {
    const a = agentConfig.account;
    if (!a || a.id) return a;
    const id = a.accountId ?? a.account_id;
    return id ? { ...a, id } : a;
  }, [agentConfig.account]);
  const allMessages = useWorkflowStore((s) => s.messages);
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
  const workflowSync = useMemo<WorkflowAgentSync | null>(
    () =>
      workflowAgentId
        ? {
            agentId: workflowAgentId,
            agentType,
            model: normalizedModel,
            account: normalizedAccount,
            accountAgents,
            setModel: setSyncModel,
            setAccount: setSyncAccount,
            inbox,
            shiftInbox,
            notifyUserMessage,
            agents,
            focusAgent: focusAgentPanel,
            activity,
            setActivity,
          }
        : null,
    [
      workflowAgentId,
      agentType,
      normalizedModel,
      normalizedAccount,
      accountAgents,
      setSyncModel,
      setSyncAccount,
      inbox,
      shiftInbox,
      notifyUserMessage,
      activity,
      setActivity,
    ],
  );
  const { activeFeature, setActiveFeature, setCodeState } = useAgentFeature();
  const desiredFeature = 'code';

  useEffect(() => {
    setCodeState({ currentProjectId, projectPath, projectName, explorerRoot });
  }, [currentProjectId, projectPath, projectName, explorerRoot, setCodeState]);

  useEffect(() => {
    if (activeFeature !== desiredFeature) setActiveFeature(desiredFeature);
  }, [activeFeature, desiredFeature, setActiveFeature]);

  return (
    <div
      ref={setRootEl}
      id="code-agent-root"
      data-zen-drop-root=""
      className="relative flex-1 h-full min-h-0 overflow-hidden"
      onDragEnter={(e) => {
        if (e.dataTransfer.types.includes(MENTION_DRAG_TYPE)) setIsDropActive(true);
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(MENTION_DRAG_TYPE)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setIsDropActive(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsDropActive(false);
      }}
      onDropCapture={() => setIsDropActive(false)}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes(MENTION_DRAG_TYPE)) return;
        e.preventDefault();
        e.stopPropagation();
        const items = readDraggedItems(e.dataTransfer);
        if (items.length === 0) return;
        e.currentTarget
          .querySelector('[role="textbox"]')
          ?.dispatchEvent(new CustomEvent(ZEN_MENTION_DROP_EVENT, { detail: items }));
      }}
    >
      {isDropActive && (
        <div className="absolute inset-0 z-[60] pointer-events-none border-2 border-dashed border-primary bg-primary/10" />
      )}
      <AgentRootContext.Provider value={rootEl}>
        <SettingsProvider>
          <MultiAgentContext.Provider value={multiAgent}>
            <AccountAgentsContext.Provider value={accountAgents}>
              <WorkflowAgentContext.Provider value={workflowSync}>
                <AgentPanel
                  initialConversationId={initialConversationId}
                  onConversationChange={onConversationChange}
                  onTitleChange={onTitleChange}
                />
              </WorkflowAgentContext.Provider>
            </AccountAgentsContext.Provider>
          </MultiAgentContext.Provider>
        </SettingsProvider>
      </AgentRootContext.Provider>
    </div>
  );
});
