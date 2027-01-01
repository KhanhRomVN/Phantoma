/**
 * ------------------------------------------------------------------
 * ChatPanel
 * ------------------------------------------------------------------
 * Component gốc của feature chat: ghép ChatHeader, ChatBody và
 * ChatFooter, khởi tạo phiên chat (useChatSession) và state UI
 * (useChatUIState) rồi truyền xuống các thành phần con.
 *
 * Đồng bộ từ Zen VSCode kèm adaptation electron:
 * - workflowAgentId ưu tiên lấy từ WorkflowAgentSync context (host Zen
 *   tab của module cung cấp); prop chỉ là fallback.
 * - ProviderConnectionStore.sync(providers) sau khi providers load
 *   (electron store nối providers ↔ connection type để chat đọc).
 * - userSendMessage: mirror tin nhắn user gõ vào workflow conversation
 *   (sub-agent tab → chuyển tiếp orchestrator; orchestrator tab → ghi
 *   thành tin user); tool/inbox send đi thẳng wrappedSendMessage.
 * - viewOnly (mở từ history với connectionType mcp): khoá chọn đáp án,
 *   continue và revert.
 *
 * Main features:
 * - Khởi tạo session chat từ currentChat và initialMessageData
 * - Render header, body (danh sách message đã parse) và footer
 * - Điều phối quay về trang chủ kèm summary (handleBackToHome)
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import React, { useCallback, useEffect } from "react";

// ── UI ──
import { motion } from "framer-motion";
import ChatHeader from "./components/ChatHeader";
import ChatBody from "./components/chatbody/ChatBody";
import ChatFooter from "./components/ChatFooter";

// ── Context (electron) ──
import { useWorkflowAgentSync } from '@renderer/widgets/Zen/features/chat/hooks/workflow/useWorkflowAgentSync';

// ── Hooks ──
import { useChatSession } from "./hooks/llm/useChatSession";
import { useChatUIState } from "./hooks/ui/useChatUIState";
import type { InitialMessageData } from "./hooks/llm/useChatSession";
import type { SendExtraOptions } from "./hooks/composer/useChatSendMessage";

// ── Stores (electron) ──
import { ProviderConnectionTypeStore } from "./stores/provider_connection_type.store";

// ── Types ──
import { ChatSession } from "./types/chat/chat.types";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const TRANSITION_BASE = { duration: 0.35, ease: EASE_OUT };
const PANEL_ENTER = {
  initial: { opacity: 0, y: 16, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  transition: { duration: 0.6, ease: EASE_OUT },
};
const FADE_UP = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: TRANSITION_BASE,
};

// ─── Interfaces ─────────────────────────────────────────────────────────
interface ChatPanelProps {
  currentChat: ChatSession | null;
  onBack: (contentToReturn?: string) => void;
  onLoadConversation?: (
    conversationId: string,
    sessionId: number,
    folderPath: string | null,
  ) => void;
  initialMessageData?: InitialMessageData | null;
  onClearInitialData?: () => void;
  workflowAgentId?: string | null;
  onConversationChange?: (conversationId: string) => void;
  onTitleChange?: (title: string) => void;
  onOpenSubView?: (view: any) => void;
  isActive?: boolean;
}

// ─── Component ──────────────────────────────────────────────────────────
const ChatPanel: React.FC<ChatPanelProps> = ({
  currentChat,
  onBack,
  onConversationChange,
  onTitleChange,
  initialMessageData,
  onClearInitialData,
  workflowAgentId: workflowAgentIdProp,
}) => {
  // ── Context (electron): host Zen tab của module cung cấp agentId/inbox ──
  const workflowSync = useWorkflowAgentSync();
  const workflowAgentId =
    (workflowSync?.agentId as ChatPanelProps["workflowAgentId"]) ??
    workflowAgentIdProp ??
    null;

  // ── State ──
  const ui = useChatUIState();

  const session = useChatSession({
    currentChat,
    initialMessageData,
    onBack,
    onClearInitialData,
    workflowAgentId,
  });

  // ── Electron: sync connection types khi providers load ──
  useEffect(() => {
    ProviderConnectionTypeStore.sync(session.providers as any[]);
  }, [session.providers]);

  // ── Electron: view-only mode (mở từ history, connectionType = mcp) ──
  const isViewOnly = !!currentChat?.viewOnly;

  useEffect(() => {
    if (session.currentConversationId) onConversationChange?.(session.currentConversationId);
  }, [session.currentConversationId, onConversationChange]);

  useEffect(() => {
    if (session.conversationTitle) onTitleChange?.(session.conversationTitle);
  }, [session.conversationTitle, onTitleChange]);

  // ── Electron: mirror tin nhắn user gõ vào workflow conversation ──
  // Tool/inbox sends bypass wrapper này (đi thẳng wrappedSendMessage).
  const userSendMessage = useCallback<typeof session.wrappedSendMessage>(
    (content, files, model, account, skipFirstRequestLogic, actionIds, uiHidden, extraOptions?: SendExtraOptions) => {
      if (workflowSync && workflowSync.agentId !== 'orchestrator') {
        if (content.trim()) {
          workflowSync.notifyUserMessage?.(content);
          const relayMsg = {
            id: `relay-${Date.now()}`,
            role: 'user',
            content: `## User Message\n<user-message>\n${content}\n</user-message>`,
            timestamp: Date.now(),
          } as any;
          session.setMessages((prev: any[]) => [...prev, relayMsg]);
        }
        return Promise.resolve();
      }
      if (workflowSync?.notifyUserMessage && content.trim()) {
        workflowSync.notifyUserMessage(content);
      }
      return session.wrappedSendMessage(
        content,
        files,
        model,
        account,
        skipFirstRequestLogic,
        actionIds,
        uiHidden,
        extraOptions,
      );
    },
    [workflowSync, session.wrappedSendMessage, session.setMessages],
  );

  // ── Callbacks ──
  const handleBackToHome = useCallback(
    (summary: string) => {
      onBack(summary);
    },
    [onBack],
  );

  // ── Render ──
  return (
    <motion.div
      className="chat-panel"
      {...PANEL_ENTER}
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        backgroundColor: "var(--secondary-bg)",
        color: "rgb(var(--text-primary))",
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={TRANSITION_BASE}
        style={{ flexShrink: 0, position: "relative", zIndex: 2 }}
      >
        <ChatHeader
          session={session}
          displayedModel={session.currentModel}
          ui={ui}
          onBack={onBack}
        />
      </motion.div>

      <ChatBody
        messages={session.parsedMessages}
        isProcessing={session.isProcessing}
        onSendToolRequest={session.memoizedHandleToolRequest}
        onSendMessage={session.wrappedSendMessage}

        toolOutputs={session.toolOutputs}
        conversationId={session.currentConversationId}
        workflowAgentId={workflowAgentId}

        onSelectOption={isViewOnly ? undefined : session.handleSelectOption}
        isRestored={session.isRestored || isViewOnly}

        onRevertConversation={
          isViewOnly || !session.canRegenerate
            ? undefined
            : session.handleRevertConversation
        }
        onAutoScrollPausedChange={ui.setAutoScrollPaused}
        scrollToBottomRef={session.scrollToBottomRef}

        isSearchOpen={ui.isSearchOpen}
        searchQuery={ui.searchQuery}
        onSearchQueryChange={ui.setSearchQuery}
        onCloseSearch={() => {
          ui.setIsSearchOpen(false);
          ui.setSearchQuery("");
        }}

        onBackToHome={handleBackToHome}
        isLoadingConversation={session.isLoadingConversation}
        canRegenerate={session.canRegenerate}
      />

      <motion.div
        {...FADE_UP}
        transition={{ ...FADE_UP.transition, delay: 0.15 }}
        style={{ flexShrink: 0, position: "relative", zIndex: 2 }}
      >
        <ChatFooter
          session={{ ...session, wrappedSendMessage: userSendMessage }}
          ui={ui}
          currentChat={currentChat}
          hasInitialMessage={!!initialMessageData}
        />
      </motion.div>
    </motion.div>
  );
};

// P0-03 FIX: Remove custom comparator — callback === checks always fail on parent rerender
// Use default React.memo shallow comparison
export default React.memo(ChatPanel);
