/**
 * ------------------------------------------------------------------
 * AgentPanel
 * ------------------------------------------------------------------
 * Panel chính của Agent, quản lý chuyển đổi giữa Home và Chat view.
 * Sử dụng keep-alive để bảo toàn state khi chuyển giữa các target/project.
 *
 * Main features:
 * - Keep-alive: mỗi target/project có một AgentView riêng, giữ mounted
 * - handleHomeSendMessage()  : Nhận message từ Home, tạo ChatSession mới
 * - handleBack()             : Quay về Home từ Chat, giữ nội dung dang dở
 * - handleLoadConversation() : Load conversation từ history vào Chat view
 * ------------------------------------------------------------------
 */

import { useState, useCallback, useRef, useEffect, useMemo } from 'react';

// ── Components ──

// CONTEXT
import { ProjectProvider } from './context/ProjectContext';
import { useAgentFeature, AgentFeatureScope, type AgentFeature } from './context/FeatureContext';
import {
  getProjectById,
  getWorkspaceRoot,
  useProjectExplorerRoot,
} from './shared/platform/code-project.adapter';

// ── Types ──


import { AgentRootContext } from './context/AgentRootContext';
import { useWorkflowAgentSync } from '@renderer/widgets/Zen/features/chat/hooks/workflow/useWorkflowAgentSync';
import { AgentWorkspace } from './context/AgentWorkspace';
import { useToolFormatSettings } from './shared/hooks/useToolFormatSettings';

import type { ChatSession } from './features/chat/types/chat/chat.types';

import ChatPanel from './features/chat';
import HomePanel from './features/home';
import { takePendingHomeSend } from './shared/pending-home-send';
import HistoryPanel from './features/history';
import MarketplacePanel from './features/marketplace';
import AccountPanel from './features/account';
import SettingsPanel from './features/setting';

// ─── Page switcher ─────────────────────────────────────────────────────────

type SubView = 'history' | 'marketplace' | 'account' | 'setting' | null;

// ─── AgentView (keep-alive unit) ───────────────────────────────────────────

interface AgentViewProps {
  feature: string;
  isVisible: boolean;
  storageKey: string;
  initialConversationId?: string | null;
  onConversationChange?: (conversationId: string | null) => void;
  onTitleChange?: (title: string | null) => void;
}

/** Một instance Agent cho một target/project cụ thể — luôn mounted, ẩn/hiện bằng CSS */
function AgentView(props: AgentViewProps) {
  const [chat, setChat] = useState({
    conversationId: props.initialConversationId ?? null,
    hasChat: !!props.initialConversationId,
  });
  const backRef = useRef<(content?: string) => void>(() => {});
  const handleBack = useCallback((content?: string) => backRef.current(content), []);

  return (
    <div
      className="flex-1 overflow-hidden bg-background flex flex-col"
      style={{ display: props.isVisible ? 'flex' : 'none' }}
    >
      <AgentWorkspace {...chat} onBack={handleBack}>
        <AgentViewBody {...props} onChatState={setChat} backRef={backRef} />
      </AgentWorkspace>
    </div>
  );
}

function AgentViewBody({
  feature,
  storageKey,
  isVisible,
  initialConversationId,
  onConversationChange,
  onTitleChange,
  onChatState,
  backRef,
}: AgentViewProps & {
  onChatState: (state: { conversationId: string | null; hasChat: boolean }) => void;
  backRef: React.MutableRefObject<(content?: string) => void>;
}) {
  const [currentChat, setCurrentChat] = useState<ChatSession | null>(() =>
    initialConversationId
      ? {
          sessionId: Date.now(),
          folderPath: (window as any).__zenWorkspaceFolderPath || null,
          conversationId: initialConversationId,
          canAccept: true,
        }
      : null,
  );
  const [initialMessageData, setInitialMessageData] = useState<{
    content: string;
    files: any[];
    model: any;
    account: any;
    conversationOverrides?: {
      useSkillEnabled?: boolean;
      toolFormat?: 'xml' | 'json';
    };
  } | null>(null);
  const [homeInitialValue, setHomeInitialValue] = useState('');
  const [subView, setSubView] = useState<SubView>(null);

  const onConversationChangeRef = useRef(onConversationChange);
  onConversationChangeRef.current = onConversationChange;
  const isVisibleRef = useRef(isVisible);
  isVisibleRef.current = isVisible;
  const chatConversationId = currentChat?.conversationId || null;

  const onTitleChangeRef = useRef(onTitleChange);
  onTitleChangeRef.current = onTitleChange;

  // Về Home (không có chat) → xóa title đang hiển thị ở header RightPanel
  useEffect(() => {
    if (isVisible && !currentChat) onTitleChangeRef.current?.(null);
  }, [currentChat, isVisible]);

  const handleChatTitleChange = useCallback((title: string) => {
    if (isVisibleRef.current) onTitleChangeRef.current?.(title);
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    onConversationChangeRef.current?.(chatConversationId);
  }, [chatConversationId, isVisible]);

  const hasChat = !!currentChat;
  useEffect(() => {
    onChatState({ conversationId: chatConversationId, hasChat });
  }, [chatConversationId, hasChat, onChatState]);

  useEffect(() => {
    if (chatConversationId) localStorage.setItem(storageKey, chatConversationId);
    else if (!hasChat) localStorage.removeItem(storageKey);
  }, [storageKey, chatConversationId, hasChat]);

  const handleChatConversationChange = useCallback((conversationId: string) => {
    if (conversationId) localStorage.setItem(storageKey, conversationId);
    onChatState({ conversationId, hasChat: true });
    if (isVisibleRef.current) onConversationChangeRef.current?.(conversationId);
  }, []);

  const handleHomeSendMessage = useCallback(
    (
      content: string,
      files: any[],
      model: any,
      account: any,
      conversationOverrides?: {
        useSkillEnabled?: boolean;
        toolFormat?: 'xml' | 'json';
        workflowAgentId?: 'orchestrator' | 'planner' | 'executor' | 'reviewer' | null;
      },
    ) => {
      setInitialMessageData({ content, files, model, account, conversationOverrides });
      const newSession: ChatSession = {
        sessionId: Date.now(),
        folderPath: (window as any).__zenWorkspaceFolderPath || null,
        conversationId: '',
        canAccept: true,
      };
      setCurrentChat(newSession);
      setHomeInitialValue('');
    },
    [],
  );

  const workflowSync = useWorkflowAgentSync();
  const handleHomeUserSend = useCallback(
    (...args: Parameters<typeof handleHomeSendMessage>) => {
      if (workflowSync?.agentId === 'orchestrator' && args[0].trim()) {
        workflowSync.notifyUserMessage?.(args[0]);
      }
      handleHomeSendMessage(...args);
    },
    [workflowSync, handleHomeSendMessage],
  );
  const pendingInbox = workflowSync?.inbox?.[0];
  const { toolFormat: inboxToolFormat } = useToolFormatSettings(
    workflowSync?.model?.providerId,
    workflowSync?.model?.id,
  );

  // Deliver send_message to a Zen tab that is still on Home: start its first conversation
  useEffect(() => {
    if (!workflowSync || !pendingInbox) return;
    if (currentChat) {
      return;
    }
    if (!workflowSync.model || !workflowSync.account) {
      return;
    }
    handleHomeSendMessage(
      `<agent-message from="${pendingInbox.from}">\n${pendingInbox.content}\n</agent-message>`,
      [],
      workflowSync.model,
      workflowSync.account,
      {
        toolFormat: inboxToolFormat,
        workflowAgentId: (workflowSync.agentType ?? workflowSync.agentId) as any,
      },
    );
    workflowSync.shiftInbox?.();
  }, [workflowSync, pendingInbox, currentChat, handleHomeSendMessage, inboxToolFormat]);

  useEffect(() => {
    if (feature !== 'code') return;
    const args = takePendingHomeSend();
    if (args) handleHomeSendMessage(...args);
  }, []);

  const handleBack = useCallback((contentToReturn?: string) => {
    setCurrentChat(null);
    setHomeInitialValue(
      typeof contentToReturn === 'string' && contentToReturn.trim() ? contentToReturn : '',
    );
  }, []);

  const handleLoadConversation = useCallback(
    (
      conversationId: string,
      _sessionId: number,
      folderPath: string | null,
      connectionType?: string,
    ) => {
      // Clear any pending initial message data so each history load starts fresh
      setInitialMessageData(null);
      // Always generate a new sessionId to ensure useEffect in useConversationRestore triggers
      const newSession: ChatSession = {
        sessionId: Date.now(),
        folderPath: folderPath || (window as any).__zenWorkspaceFolderPath || null,
        conversationId,
        canAccept: true,
        viewOnly: connectionType === 'mcp',
      };
      setCurrentChat(newSession);
      setSubView(null);
    },
    [],
  );

  backRef.current = handleBack;

  // Listen for reset to home event from RightPanel Plus button
  useEffect(() => {
    const handleResetToHome = () => {
      if (isVisible) {
        handleBack();
      }
    };

    window.addEventListener('agent:resetToHome', handleResetToHome);
    return () => {
      window.removeEventListener('agent:resetToHome', handleResetToHome);
    };
  }, [isVisible, handleBack]);

  return (
    <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
      <div className="relative flex-1 min-h-0 overflow-hidden flex flex-col">
        {currentChat ? (
          <ChatPanel
            key={currentChat.sessionId} // Force remount when sessionId changes
            currentChat={currentChat}
            onBack={handleBack}
            onLoadConversation={handleLoadConversation}
            initialMessageData={initialMessageData}
            onClearInitialData={() => setInitialMessageData(null)}
            onConversationChange={handleChatConversationChange}
            onTitleChange={handleChatTitleChange}
            onOpenSubView={setSubView}
            isActive={isVisible}
          />
        ) : (
          <HomePanel
            onSendMessage={handleHomeUserSend}
            onLoadConversation={handleLoadConversation}
            initialValue={homeInitialValue}
            onOpenSubView={setSubView}
          />
        )}
        {subView === 'history' && (
          <HistoryPanel
            isOpen={true}
            onClose={() => setSubView(null)}
            onLoadConversation={handleLoadConversation}
            onNavigate={setSubView}
          />
        )}
        {subView === 'marketplace' && (
          <MarketplacePanel
            isOpen={true}
            onClose={() => setSubView(null)}
            onNavigate={setSubView}
          />
        )}
        {subView === 'account' && (
          <AccountPanel isOpen={true} onClose={() => setSubView(null)} onNavigate={setSubView} />
        )}
        {subView === 'setting' && (
          <SettingsPanel isOpen={true} onClose={() => setSubView(null)} onNavigate={setSubView} />
        )}
      </div>
    </div>
  );
}

// ─── AgentPanel ────────────────────────────────────────────────────────────

interface AgentPanelProps {
  initialConversationId?: string | null;
  onConversationChange?: (conversationId: string | null) => void;
  /** Title conversation đang hiển thị (null khi ở Home) — dùng cho tab 'Zen|<title>' ở CodeAgent. */
  onTitleChange?: (title: string | null) => void;
  /** Feature do module host chỉ định; bỏ trống thì lấy từ FeatureContext. */
  feature?: AgentFeature;
  /** Host tự lưu conversationId theo từng tab: không fallback về localStorage dùng chung theo project. */
  persistByHost?: boolean;
}

export function AgentPanel({
  initialConversationId,
  onConversationChange,
  onTitleChange,
  feature,
  persistByHost,
}: AgentPanelProps) {
  const firstViewKeyRef = useRef<string | null>(null);
  const [rootEl, setRootEl] = useState<HTMLElement | null>(null);
  const { activeFeature: contextFeature, emulateState, codeState, reconState } = useAgentFeature();
  const activeFeature = feature ?? contextFeature;
  const { activeTargetId, targetStates } = emulateState;
  const { currentProjectId } = codeState;
  const currentExplorerRoot = useProjectExplorerRoot(currentProjectId);
  const { activeTargetId: reconActiveTargetId, targets: reconTargets } = reconState;
  const openedKeysRef = useRef<Set<string>>(new Set());
  const [, forceUpdate] = useState(0);

  // Xác định active key dựa trên feature
  const activeKey = useMemo(() => {
    let key: string | null = null;

    if (activeFeature === 'emulate' && activeTargetId) {
      key = `emulate:${activeTargetId}`;
      // Set global context for conversation service
      (window as any).__activeFeature = 'emulate';
      (window as any).__activeTargetId = activeTargetId;
    } else if (activeFeature === 'code' && currentProjectId) {
      key = `code:${currentProjectId}`;
      // Set global context for conversation service
      (window as any).__activeFeature = 'code';
      (window as any).__currentProjectId = currentProjectId;
      // Workspace folder path — key hash dùng CHUNG với Zen (PathService).
      const root = getWorkspaceRoot(getProjectById(currentProjectId));
      if (root) (window as any).__zenWorkspaceFolderPath = root;
    } else if (activeFeature === 'recon' && reconActiveTargetId) {
      key = `recon:${reconActiveTargetId}`;
      // Set global context for conversation service
      (window as any).__activeFeature = 'recon';
      (window as any).__activeTargetId = reconActiveTargetId;
    }
    // Chưa có target/project vẫn hiển thị Zen
    if (!key) {
      const fallback =
        activeFeature === 'emulate' || activeFeature === 'recon' ? activeFeature : 'code';
      key = `${fallback}:default`;
      (window as any).__activeFeature = fallback;
      (window as any).__activeTargetId = null;
    }
    return key;
  }, [
    activeFeature,
    activeTargetId,
    currentProjectId,
    currentExplorerRoot,
    reconActiveTargetId,
  ]);

  // Khi activeKey thay đổi, thêm vào openedKeys
  useEffect(() => {
    if (activeKey && !openedKeysRef.current.has(activeKey)) {
      openedKeysRef.current.add(activeKey);
      forceUpdate((n) => n + 1);
    }
  }, [activeKey]);

  // Cleanup keys không còn hợp lệ (target/project đã bị xóa)
  useEffect(() => {
    const keys = Array.from(openedKeysRef.current);
    let changed = false;
    for (const key of keys) {
      if (key.endsWith(':default')) continue;
      // emulate keys được giữ: target chưa start không có targetStates, xóa theo đó sẽ mất chat
      if (key.startsWith('recon:')) {
        const targetId = key.slice('recon:'.length);
        if (!reconTargets.find((t) => t.id === targetId)) {
          openedKeysRef.current.delete(key);
          changed = true;
        }
      }
      // code keys được giữ vĩnh viễn — project có thể bị xóa nhưng state vẫn trong memory
      // upgrade path: cleanup code keys khi project bị remove khỏi useCodeStore
    }
    if (changed) {
      forceUpdate((n) => n + 1);
    }
  }, [targetStates, reconTargets]);

  return (
    <ProjectProvider>
      <AgentRootContext.Provider value={rootEl}>
        <div
          ref={setRootEl}
          className="zen-root flex flex-col bg-background rounded-xl overflow-clip shadow-2xl h-full font-sans text-text-primary relative"
        >
          {/* Keep-alive views — tất cả đều mounted, chỉ activeKey hiển thị */}
          <div className="flex-1 overflow-hidden bg-background flex flex-col">
            {Array.from(openedKeysRef.current).map((key) => {
              const feature = key.startsWith('emulate:')
                ? 'emulate'
                : key.startsWith('recon:')
                  ? 'recon'
                  : 'code';
              if (firstViewKeyRef.current === null) firstViewKeyRef.current = key;
              return (
                <AgentFeatureScope key={key} feature={feature}>
                  <AgentView
                    feature={feature}
                    storageKey={`zen-current-conv:${key}`}
                    isVisible={key === activeKey}
                    initialConversationId={
                      persistByHost
                        ? initialConversationId
                        : ((key === firstViewKeyRef.current ? initialConversationId : undefined) ??
                          localStorage.getItem(`zen-current-conv:${key}`))
                    }
                    onConversationChange={onConversationChange}
                    onTitleChange={onTitleChange}
                  />
                </AgentFeatureScope>
              );
            })}
          </div>
        </div>
      </AgentRootContext.Provider>
    </ProjectProvider>
  );
}
