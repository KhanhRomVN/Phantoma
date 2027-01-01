/**
 * ------------------------------------------------------------------
 * Agent Workspace
 * ------------------------------------------------------------------
 * Port phần quản lý multi-agent từ App.tsx của Zen VSCode: giữ danh sách
 * panel sub-agent, xử lý sự kiện mở/đóng/focus và chuyển panel đang hiện.
 *
 * Main features:
 * - AgentWorkspace      : Bọc chat chính và các panel sub-agent
 * - getOpenAgentIds()   : Id các agent đang có panel
 * ------------------------------------------------------------------
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import ChatPanel from '../features/chat';
import {
  CLOSE_AGENT_PANEL_EVENT,
  FOCUS_AGENT_PANEL_EVENT,
  OPEN_AGENT_PANEL_EVENT,
} from '../features/chat/constants/agents.constants';
import { AgentScopeContext } from '../features/chat/contexts/agent-scope.context';
import {
  registerOrchestratorConversationResolver,
  useWorkflowStore,
} from '../features/chat/stores/workflow.store';
import { ORCHESTRATOR_AGENT } from '../features/chat/types/agent/agents.types';
import { MultiAgentContext } from './MultiAgentContext';

interface AgentPanelEntry {
  agentId: string;
  title: string;
  sessionId: number;
  conversationId?: string;
}

// Workflow store là global nên mỗi thời điểm chỉ một workspace được làm orchestrator
let owner: {
  conversationId: string | null;
  agentIds: string[];
  busy: boolean;
} | null = null;

export const getOpenAgentIds = (): string[] => owner?.agentIds ?? [];

registerOrchestratorConversationResolver(() => owner?.conversationId ?? null);

const subAgentsOf = (conversationId: string) =>
  useWorkflowStore
    .getState()
    .agents.filter((a) => a.id !== ORCHESTRATOR_AGENT.id && a.conversationId === conversationId);

const isMultiConversation = (conversationId: string) =>
  useWorkflowStore.getState().orchestratorConversationId === conversationId ||
  subAgentsOf(conversationId).length > 0;

interface AgentWorkspaceProps {
  conversationId: string | null;
  hasChat: boolean;
  onBack: (contentToReturn?: string) => void;
  children: ReactNode;
}

export function AgentWorkspace({ conversationId, hasChat, onBack, children }: AgentWorkspaceProps) {
  const self = useRef<NonNullable<typeof owner>>({
    conversationId: null,
    agentIds: [],
    busy: false,
  });
  const [enabled, setEnabled] = useState(false);
  const [panels, setPanels] = useState<AgentPanelEntry[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const hadChatRef = useRef(hasChat);
  const previousIdRef = useRef<string | null>(null);

  const claim = useCallback((): boolean => {
    if (owner && owner !== self.current && owner.busy) return false;
    owner = self.current;
    return true;
  }, []);

  useEffect(() => {
    self.current.busy = hasChat || !!conversationId;
  }, [hasChat, conversationId]);

  const reset = useCallback(() => {
    if (owner === self.current) owner = null;
    setEnabled(false);
    setPanels([]);
    setActiveId(null);
  }, []);

  useEffect(() => () => void (owner === self.current && (owner = null)), []);

  // Tab trống chỉ giữ lựa chọn mode; quyền orchestrator được giành lại khi tab bắt đầu chat
  useEffect(() => {
    if (enabled && (hasChat || conversationId) && !claim()) reset();
  }, [enabled, hasChat, conversationId, claim, reset]);

  useEffect(() => {
    if (hadChatRef.current && !hasChat) {
      reset();
      previousIdRef.current = null;
    }
    hadChatRef.current = hasChat;
  }, [hasChat, reset]);

  useEffect(() => {
    self.current.conversationId = conversationId;
    if (!conversationId || previousIdRef.current === conversationId) return;
    const switched = previousIdRef.current !== null;
    previousIdRef.current = conversationId;
    if (isMultiConversation(conversationId) && claim()) {
      setEnabled(true);
      setActiveId(null);
      setPanels(
        subAgentsOf(conversationId).map((a, i) => ({
          agentId: a.id,
          title: a.title ?? a.name,
          sessionId: Date.now() + i,
          conversationId: a.chatConversationId ?? undefined,
        })),
      );
    } else if (switched) {
      reset();
    } else if (owner === self.current) {
      useWorkflowStore.getState().adoptOrphanMessages(conversationId);
    }
  }, [conversationId, claim, reset]);

  useEffect(() => {
    self.current.agentIds = enabled ? [ORCHESTRATOR_AGENT.id, ...panels.map((p) => p.agentId)] : [];
  }, [enabled, panels]);

  useEffect(() => {
    if (!enabled) return;
    const addPanel = (agentId: string, title?: string) =>
      setPanels((prev) =>
        prev.some((p) => p.agentId === agentId)
          ? prev
          : [...prev, { agentId, title: title ?? agentId, sessionId: Date.now() }],
      );
    const onOpen = (e: Event) => {
      const { agentId, title, done } = (e as CustomEvent).detail ?? {};
      if (!agentId || !hadChatRef.current) return done?.(false);
      addPanel(agentId, title);
      done?.(true);
    };
    const onClose = (e: Event) => {
      const { agentId } = (e as CustomEvent).detail ?? {};
      setPanels((prev) => prev.filter((p) => p.agentId !== agentId));
      setActiveId((current) => (current === agentId ? null : current));
    };
    const onFocus = (e: Event) => {
      const { agentId, title } = (e as CustomEvent).detail ?? {};
      if (!agentId) return;
      if (agentId === ORCHESTRATOR_AGENT.id) return setActiveId(null);
      addPanel(agentId, title);
      setActiveId(agentId);
    };
    window.addEventListener(OPEN_AGENT_PANEL_EVENT, onOpen);
    window.addEventListener(CLOSE_AGENT_PANEL_EVENT, onClose);
    window.addEventListener(FOCUS_AGENT_PANEL_EVENT, onFocus);
    return () => {
      window.removeEventListener(OPEN_AGENT_PANEL_EVENT, onOpen);
      window.removeEventListener(CLOSE_AGENT_PANEL_EVENT, onClose);
      window.removeEventListener(FOCUS_AGENT_PANEL_EVENT, onFocus);
    };
  }, [enabled]);

  // ASSUMED: nhớ mode dùng chung cho mọi workspace, áp dụng khi chưa có hội thoại
  useEffect(() => {
    if (conversationId || enabled) return;
    if (localStorage.getItem('zen-workflow-mode') === 'delegation' && claim()) setEnabled(true);
  }, [conversationId, hasChat, enabled, claim]);

  const multiAgent = useMemo(
    () => ({
      enabled,
      get blocked() {
        return !!owner && owner !== self.current && owner.busy;
      },
      toggle: () => {
        if (enabled) {
          localStorage.setItem('zen-workflow-mode', 'standard');
          reset();
        } else if (claim()) {
          localStorage.setItem('zen-workflow-mode', 'delegation');
          setEnabled(true);
        }
      },
    }),
    [enabled, claim, reset],
  );

  return (
    <MultiAgentContext.Provider value={multiAgent}>
      <div className={activeId ? 'hidden' : 'flex-1 min-h-0 flex flex-col'}>
        <AgentScopeContext.Provider
          value={{ agentId: enabled ? ORCHESTRATOR_AGENT.id : null, isActive: !activeId }}
        >
          {children}
        </AgentScopeContext.Provider>
      </div>
      {hasChat &&
        panels.map((p) => (
          <div
            key={p.agentId}
            className={activeId === p.agentId ? 'flex-1 min-h-0 flex flex-col' : 'hidden'}
          >
            <AgentScopeContext.Provider
              value={{ agentId: p.agentId, isActive: activeId === p.agentId }}
            >
                <ChatPanel
                  currentChat={{
                    sessionId: p.sessionId,
                    folderPath: (window as any).__zenWorkspaceFolderPath || null,
                    conversationId: p.conversationId ?? '',
                    canAccept: true,
                  }}
                  onBack={onBack}
                  workflowAgentId={p.agentId}
                />
            </AgentScopeContext.Provider>
          </div>
        ))}
    </MultiAgentContext.Provider>
  );
}