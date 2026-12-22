import React, { useRef, useEffect, useMemo } from 'react';
/**
 * ------------------------------------------------------------------
 * ChatBody
 * ------------------------------------------------------------------
 * Component chính hiển thị danh sách messages trong chat.
 * Xử lý parsing, pagination, scroll behavior, và tool actions.
 *
 * Main features:
 * - Parse AI response thành groups hiển thị
 * - Phân trang messages với LoadMore
 * - Auto-scroll khi có message mới
 * - Xử lý tool actions (execute/approve/reject)
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──

import { cn } from '@renderer/utils/cn';

// ── Types ──
import { parseAIResponse } from '../../processing/parsers/response/response.parser';
import type { ParsedResponse } from '../../types/parsed_response.types';
import type { ToolAction } from '../../types/tool_action.types';
import { Message } from '../../types/message.types';

// ── Constants ──
import { EXECUTION_STATUS } from '../../constants/tool_execution';
import { DEFAULT_TOOL_FORMAT } from '../../registries/tool_format.registry';
import type { ToolFormatId } from '../../types/tool_format.types';

// ── Hooks ──
import { useCollapseSections } from '../../hooks/ui/useCollapseSections';
import { useToolActions } from '../../hooks/tools/useToolActions';
import { useScrollBehavior } from '../../hooks/ui/useScrollBehavior';
import { useMessagePagination } from '../../hooks/ui/useMessagePagination';

// ── Context ──

// ── Components ──
import ChatBodySkeleton from './ChatBodySkeleton';
import { LoadMoreButton } from './LoadMoreButton';

import SearchBar from './SearchBar';
import ContinuingIndicator from './ContinuingIndicatorBox';
import WaitingIndicator from './WaitingIndicator';
import ContinueTaskButton from './ContinueTaskButton';
import QueuedMessages from './QueuedMessages';
import OtherAgentsActivity from './OtherAgentsActivity';
import UserMessageBox from './UserMessageBox';
import AIMessageBox from './aimessagebox/AIMessageBox';
import MessageBar from './aimessagebox/MessageBar';
import ToolSection, { ToolSectionItem, toToolSectionItem } from './ToolSection';
import {
  parseAgentMessage,
  useWorkflowAgentSync,
} from '@renderer/components/Widgets/Zen/context/WorkflowAgentContext';
import ReceivedAgentMessageBox from './ReceivedAgentMessageBox';
import {
  TERMINAL_STATUS,
  TOOL_ACTION_TYPES,
} from '@renderer/components/Widgets/Zen/shared/types/tool-constants';

// ─── Types ──────────────────────────────────────────────────────────────
interface ChatBodyProps {
  messages: Message[];
  isProcessing: boolean;
  onSendToolRequest?: (
    action: ToolAction | ToolAction[],
    message: Message,
    isAutoTrigger?: boolean,
    actionType?: (typeof TOOL_ACTION_TYPES)[keyof typeof TOOL_ACTION_TYPES],
  ) => void;
  onToolAction?: (
    actionId: string,
    actionType: (typeof TOOL_ACTION_TYPES)[keyof typeof TOOL_ACTION_TYPES],
    toolName?: string,
  ) => void;
  onSendMessage?: (
    content: string,
    files?: any[],
    model?: any,
    account?: any,
    skipFirstRequestLogic?: boolean,
    actionIds?: string[],
    uiHidden?: boolean,
  ) => void | Promise<void>;
  onSelectOption?: (messageId: string, option: string) => void;
  firstRequestMessageId?: string;
  executionState?: {
    total: number;
    completed: number;
    status: (typeof EXECUTION_STATUS)[keyof typeof EXECUTION_STATUS];
  };
  toolOutputs?: Record<string, { output: string; isError: boolean }>;
  terminalStatus?: Record<string, (typeof TERMINAL_STATUS)[keyof typeof TERMINAL_STATUS]>;
  onLoadConversation?: (conversationId: string, tabId: number, folderPath: string | null) => void;
  onRevertConversation?: (messageId: string, timestamp: number) => void;
  onAutoScrollPausedChange?: (paused: boolean) => void;
  scrollToBottomRef?: React.MutableRefObject<(() => void) | null>;
  isContinuing?: boolean;
  onGitConfirm?: (items: any[]) => void;
  onGitCancel?: () => void;
  gitStatusItems?: any[];
  gitStatusBranch?: string;
  isGitProcessing?: boolean;
  isGitStatusVisible?: boolean;
  onBackToHome?: (summary: string) => void;
  isLoadingConversation?: boolean;
  feature?: string | null;
  toolFormat?: ToolFormatId;
}

export interface ExtendedChatBodyProps extends ChatBodyProps {
  executionState?: {
    total: number;
    completed: number;
    status: (typeof EXECUTION_STATUS)[keyof typeof EXECUTION_STATUS];
  };
  toolOutputs?: Record<string, { output: string; isError: boolean }>;
  terminalStatus?: Record<string, (typeof TERMINAL_STATUS)[keyof typeof TERMINAL_STATUS]>;
  activeTerminalIds?: Set<string>;
  attachedTerminalIds?: Set<string>;
  conversationId?: string;
  previousAssistantMessage?: Message;
  isRestored?: boolean;
  onContinue?: () => void;
  hasInitialMessage?: boolean;
  singleLineReviewActions?: Record<string, { action: any; actionId: string; messageId: string }>;
  onConfirmSingleLineAction?: (actionId: string) => void;
  onRejectSingleLineAction?: (actionId: string) => void;
  isSearchOpen?: boolean;
  searchQuery?: string;
  onSearchQueryChange?: (q: string) => void;
  onCloseSearch?: () => void;
  onApproveDangerousAction?: (actionId: string) => void;
  onRejectDangerousAction?: (actionId: string) => void;
}

// ─────────────────────────────────────────────────────────────────────────────
// Error Boundary for Message Rendering
// ─────────────────────────────────────────────────────────────────────────────

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class MessageBoxErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[MessageBox] Render error caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-3 px-4 flex flex-col gap-2">
          <div className="flex items-start justify-between w-full">
            <div className="flex items-start gap-2 flex-1 min-w-0">
              <div
                className="relative w-4 h-4 shrink-0 flex items-center justify-center mt-0.5"
                title="Error - Render failed"
              >
                <div className="w-2 h-2 rounded-full bg-error" />
              </div>
            </div>

            <div className="shrink-0 ml-2">
              <span className="text-[12px] font-semibold text-error uppercase tracking-[0.5px]">
                ERROR
              </span>
            </div>
          </div>

          {this.state.error && (
            <div className="py-3 px-4 rounded-md border border-error/30 bg-error/5">
              <pre className="text-[12px] text-text-secondary m-0 whitespace-pre-wrap break-words max-h-[120px] overflow-y-auto font-mono">
                {this.state.error.message}
              </pre>
            </div>
          )}
        </div>
      );
    }

    return <>{this.props.children}</>;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// MessageBox Props Interface
// ─────────────────────────────────────────────────────────────────────────────

interface MessageBoxProps {
  message: Message;
  parsedContent: ParsedResponse;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  /** Feature/module hiện tại (code/recon/emulate) để chọn renderer đúng module. */
  feature?: string | null;
  clickedActions: Set<string>;
  failedActions?: Set<string>;
  rejectedActions?: Set<string>;
  onToolClick: (
    action: any,
    message: Message,
    index: number,
    type: (typeof TOOL_ACTION_TYPES)[keyof typeof TOOL_ACTION_TYPES],
  ) => void;
  requestNumber?: number | null;
  executionState?: {
    total: number;
    completed: number;
    status: (typeof EXECUTION_STATUS)[keyof typeof EXECUTION_STATUS];
  };
  isLastMessage?: boolean;
  hasNextAssistantMessage?: boolean;
  toolOutputs?: Record<string, { output: string; isError: boolean }>;
  terminalStatus?: Record<string, (typeof TERMINAL_STATUS)[keyof typeof TERMINAL_STATUS]>;
  nextUserMessage?: Message;
  allMessages?: Message[];
  activeTerminalIds?: Set<string>;
  attachedTerminalIds?: Set<string>;
  conversationId?: string;
  previousAssistantMessage?: Message;
  isGenerating?: boolean;
  onSendMessage?: (
    content: string,
    files?: any[],
    model?: any,
    account?: any,
    skipLogic?: boolean,
    actionIds?: string[],
    uiHidden?: boolean,
  ) => void;
  onSelectOption?: (messageId: string, option: string) => void;
  onRevertConversation?: (messageId: string, timestamp: number) => void;
  singleLineReviewActions?: Record<string, { action: any; actionId: string; messageId: string }>;
  onConfirmSingleLineAction?: (actionId: string) => void;
  onRejectSingleLineAction?: (actionId: string) => void;
  onGitConfirm?: (items: any[]) => void;
  onGitCancel?: () => void;
  gitStatusItems?: any[];
  gitStatusBranch?: string;
  isGitProcessing?: boolean;
  isGitStatusVisible?: boolean;
  onBackToHome?: (summary: string) => void;
  responseNumber?: number | null;
  onRetryRequest?: (messageId: string) => void;
  isRestored?: boolean;
  onApproveDangerousAction?: (actionId: string) => void;
  onRejectDangerousAction?: (actionId: string) => void;
  inToolChain?: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// MessageBox Component (Inline - previously in MessageBox.tsx)
// ─────────────────────────────────────────────────────────────────────────────

const MessageBoxComponent: React.FC<MessageBoxProps> = (props) => {
  const { message, onRevertConversation, onSendMessage, conversationId } = props;
  const workflowSync = useWorkflowAgentSync();

  if (message.role === 'user') {
    if (workflowSync && parseAgentMessage(message.content)) {
      return <ReceivedAgentMessageBox message={message} />;
    }
    return (
      <UserMessageBox
        message={message}
        conversationId={conversationId}
        onRevertConversation={onRevertConversation}
        onSendMessage={onSendMessage}
      />
    );
  }

  return <AIMessageBox {...props} />;
};

// Memoize to prevent unnecessary re-renders
const MessageBox = React.memo(MessageBoxComponent, (prevProps, nextProps) => {
  if (prevProps.inToolChain !== nextProps.inToolChain) return false;
  const isStreaming = prevProps.isGenerating === true && nextProps.isGenerating === true;

  if (isStreaming) {
    const streamingPropsEqual =
      prevProps.message.id === nextProps.message.id &&
      prevProps.message.content === nextProps.message.content &&
      prevProps.message.thinking === nextProps.message.thinking &&
      prevProps.clickedActions === nextProps.clickedActions &&
      prevProps.failedActions === nextProps.failedActions &&
      prevProps.rejectedActions === nextProps.rejectedActions;
    return streamingPropsEqual;
  }

  const propsAreEqual =
    prevProps.message.id === nextProps.message.id &&
    prevProps.message.content === nextProps.message.content &&
    prevProps.message.thinking === nextProps.message.thinking &&
    prevProps.clickedActions === nextProps.clickedActions &&
    prevProps.failedActions === nextProps.failedActions &&
    prevProps.rejectedActions === nextProps.rejectedActions &&
    prevProps.isGenerating === nextProps.isGenerating &&
    prevProps.toolOutputs === nextProps.toolOutputs;
  return propsAreEqual;
});

// Wrap with error boundary
const MessageBoxWithErrorBoundary: React.FC<MessageBoxProps> = (props) => (
  <MessageBoxErrorBoundary>
    <MessageBox {...props} />
  </MessageBoxErrorBoundary>
);

// ─────────────────────────────────────────────────────────────────────────────
// ChatBody Component
// ─────────────────────────────────────────────────────────────────────────────

const ChatBodyInternal: React.FC<ExtendedChatBodyProps> = ({
  messages,
  isProcessing,
  onSendToolRequest,
  onSendMessage,
  executionState,
  toolOutputs,
  terminalStatus,
  activeTerminalIds,
  attachedTerminalIds,
  conversationId,
  onToolAction,
  onSelectOption,
  isRestored = false,
  isContinuing = false,
  onContinue,
  onRevertConversation,
  onAutoScrollPausedChange,
  scrollToBottomRef,
  singleLineReviewActions,
  onConfirmSingleLineAction,
  onRejectSingleLineAction,
  isSearchOpen = false,
  searchQuery = '',
  onSearchQueryChange,
  onCloseSearch,
  onGitConfirm,
  onGitCancel,
  gitStatusItems,
  gitStatusBranch,
  isGitProcessing,
  isGitStatusVisible = true,
  onBackToHome,
  isLoadingConversation = false,
  feature,
  toolFormat = DEFAULT_TOOL_FORMAT,
  onApproveDangerousAction,
  onRejectDangerousAction,
}: ExtendedChatBodyProps) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const { hiddenCount, loadMore, loadAll, hasHiddenMessages } = useMessagePagination({
    messages,
    messagesPerPage: 10,
  });

  const parseCacheRef = useRef<Map<string, ParsedResponse>>(new Map());
  const lastParsedMessagesRef = useRef<any[]>([]);

  // Clear cache when messages array is reset (empty)
  useEffect(() => {
    if (messages.length === 0) {
      parseCacheRef.current.clear();
      lastParsedMessagesRef.current = [];
    }
  }, [messages.length]);

  const parsedMessages = useMemo(() => {
    if (messages.length > 0 && messages[0].parsed !== undefined) {
      const messagesUnchanged =
        lastParsedMessagesRef.current.length === messages.length &&
        messages.every(
          (msg, i) =>
            msg.id === lastParsedMessagesRef.current[i]?.id &&
            msg.content === lastParsedMessagesRef.current[i]?.content,
        );

      if (messagesUnchanged) {
        return lastParsedMessagesRef.current;
      }

      lastParsedMessagesRef.current = messages;
      return messages;
    }

    const cache = parseCacheRef.current;
    const PARSE_CACHE_MAX_ENTRIES = 200;

    const result = messages.map((msg) => {
      const contentCacheKey = `${feature ?? ''}::${toolFormat}::${msg.content}`;
      let parsed = cache.get(contentCacheKey);
      if (!parsed) {
        parsed = parseAIResponse(msg.content, toolFormat, feature);
        if (cache.size >= PARSE_CACHE_MAX_ENTRIES) {
          cache.delete(cache.keys().next().value as string);
        }
        cache.set(contentCacheKey, parsed);
      }
      return { ...msg, parsed };
    });

    lastParsedMessagesRef.current = result;
    return result;
  }, [messages, feature, toolFormat]);

  const { collapsedSections, toggleCollapse } = useCollapseSections();
  const { clickedActions, handleToolClick, failedActions, rejectedActions } = useToolActions({
    onSendToolRequest,
    onToolAction,
    parsedMessages,
    isProcessing,
    isRestored,
    conversationId: conversationId ?? null,
  });
  const { autoScrollPaused, scrollToBottom } = useScrollBehavior(
    messagesEndRef as any,
    bodyRef as any,
    messages,
    isProcessing,
  );

  const prevPausedRef = useRef(false);
  useEffect(() => {
    if (autoScrollPaused !== prevPausedRef.current) {
      prevPausedRef.current = autoScrollPaused;
      onAutoScrollPausedChange?.(autoScrollPaused);
    }
  }, [autoScrollPaused, onAutoScrollPausedChange]);

  useEffect(() => {
    if (scrollToBottomRef) scrollToBottomRef.current = scrollToBottom;
  }, [scrollToBottom, scrollToBottomRef]);

  const hasUnexecutedAutoActions = useMemo(() => {
    if (!isRestored || messages.length === 0) return false;
    const lastMessage = messages[messages.length - 1];
    if (lastMessage.role !== 'assistant') return false;
    const parsed = parsedMessages[parsedMessages.length - 1]?.parsed;
    if (!parsed || !parsed.actions || parsed.actions.length === 0) return false;
    // ASSUMED: nút Continue hiển thị khi conversation restore còn action chưa thực thi
    return parsed.actions.some((_action: any, idx: number) => {
      const actionId = `${lastMessage.id}-action-${idx}`;
      const hasOutput = toolOutputs && toolOutputs[actionId];
      const isClicked = clickedActions.has(actionId);
      return !hasOutput && !isClicked;
    });
  }, [messages, parsedMessages, isRestored, toolOutputs, clickedActions]);

  const parsedById = useMemo(
    () => new Map(parsedMessages.map((pm) => [pm.id, pm])),
    [parsedMessages],
  );

  const messageNeighbors = useMemo(() => {
    const nextUser = new Array<(typeof messages)[number] | undefined>(messages.length);
    const prevAssistant = new Array<(typeof messages)[number] | undefined>(messages.length);
    const indexById = new Map<string, number>();
    let upcomingUser: (typeof messages)[number] | undefined;
    for (let i = messages.length - 1; i >= 0; i--) {
      nextUser[i] = upcomingUser;
      if (messages[i].role === 'user') upcomingUser = messages[i];
    }
    let lastAssistant: (typeof messages)[number] | undefined;
    for (let i = 0; i < messages.length; i++) {
      indexById.set(messages[i].id, i);
      prevAssistant[i] = lastAssistant;
      if (messages[i].role === 'assistant') lastAssistant = messages[i];
    }
    return { nextUser, prevAssistant, indexById };
  }, [messages]);

  // Response đang stream không được render (kể cả thanh token), chỉ hiện indicator
  const { visibleMessages, pendingMessage } = useMemo(() => {
    const filtered = messages.filter((msg) => !msg.uiHidden && !msg.isCancelled);
    const last = filtered[filtered.length - 1];
    const pending = isProcessing && last?.role === 'assistant' && !last.isError ? last : undefined;
    return { visibleMessages: pending ? filtered.slice(0, -1) : filtered, pendingMessage: pending };
  }, [messages, isProcessing]);

  const lastAssistantIndex = useMemo(() => {
    for (let i = visibleMessages.length - 1; i >= 0; i--) {
      if (visibleMessages[i].role === 'assistant') return i;
    }
    return -1;
  }, [visibleMessages]);

  return (
    <div
      ref={bodyRef}
      className={cn(
        'chat-body-scroll bg-background flex-1 overflow-y-auto overflow-x-hidden py-4 flex flex-col gap-2 text-[15px] relative',
        visibleMessages.length > 0 ? 'pb-[200px]' : 'pb-4',
      )}
      style={{ paddingInline: 'max(16px, calc((100% - 680px) / 2 + 16px))' }}
    >
      {isLoadingConversation ? (
        <>
          <ChatBodySkeleton />
        </>
      ) : (
        <>
          {isSearchOpen && (
            <SearchBar
              searchQuery={searchQuery}
              onSearchQueryChange={onSearchQueryChange}
              onCloseSearch={onCloseSearch}
              bodyRef={bodyRef as any}
            />
          )}

          {hasHiddenMessages && (
            <LoadMoreButton hiddenCount={hiddenCount} onLoadMore={loadMore} onLoadAll={loadAll} />
          )}

          {(() => {
            let assistantResponseCount = 0;
            const rendered = visibleMessages.map((message, index) => {
              if (message.content?.startsWith('__MODEL_SWITCH__::')) {
                return null;
              }

              const parsedMessage = parsedById.get(message.id);
              if (!parsedMessage || !parsedMessage.parsed) return null;
              const parsedContent = parsedMessage.parsed;

              if (message.role === 'assistant') {
                assistantResponseCount++;
              }
              const currentResponseNumber =
                message.role === 'assistant' ? assistantResponseCount : null;

              const messageIndex = messageNeighbors.indexById.get(message.id) ?? -1;
              const nextUserMessage = messageNeighbors.nextUser[messageIndex];
              const previousAssistantMessage = messageNeighbors.prevAssistant[messageIndex];

              const nextVisibleMessage = visibleMessages[index + 1];
              const hasNextAssistantMessage = nextVisibleMessage?.role === 'assistant';

              return (
                <MessageBoxWithErrorBoundary
                  key={message.id}
                  message={message}
                  parsedContent={parsedContent}
                  nextUserMessage={nextUserMessage}
                  responseNumber={currentResponseNumber}
                  isGenerating={isProcessing && index === visibleMessages.length - 1}
                  isCollapsed={
                    message.role === 'user' ? collapsedSections.has(`prompt-${message.id}`) : false
                  }
                  onToggleCollapse={() => toggleCollapse(`prompt-${message.id}`)}
                  clickedActions={clickedActions}
                  failedActions={failedActions}
                  rejectedActions={rejectedActions}
                  onToolClick={handleToolClick}
                  executionState={executionState}
                  isLastMessage={
                    message.role === 'assistant' &&
                    (index === visibleMessages.length - 1 || index === lastAssistantIndex) &&
                    hasNextAssistantMessage === false
                  }
                  hasNextAssistantMessage={hasNextAssistantMessage}
                  toolOutputs={toolOutputs}
                  terminalStatus={terminalStatus}
                  allMessages={messages}
                  activeTerminalIds={activeTerminalIds}
                  attachedTerminalIds={attachedTerminalIds}
                  conversationId={conversationId}
                  previousAssistantMessage={previousAssistantMessage}
                  onSendMessage={onSendMessage}
                  onSelectOption={onSelectOption}
                  onRevertConversation={onRevertConversation}
                  singleLineReviewActions={singleLineReviewActions}
                  onConfirmSingleLineAction={onConfirmSingleLineAction}
                  onRejectSingleLineAction={onRejectSingleLineAction}
                  onGitConfirm={onGitConfirm}
                  onGitCancel={onGitCancel}
                  gitStatusItems={gitStatusItems}
                  gitStatusBranch={gitStatusBranch}
                  isGitProcessing={isGitProcessing}
                  isGitStatusVisible={isGitStatusVisible}
                  onBackToHome={onBackToHome}
                  isRestored={isRestored}
                  onApproveDangerousAction={onApproveDangerousAction}
                  onRejectDangerousAction={onRejectDangerousAction}
                  feature={feature}
                  onRetryRequest={(messageId: string) => {
                    const msgIndex = messages.findIndex((m) => m.id === messageId);
                    if (msgIndex <= 0) return;

                    let prevUserMsg: Message | null = null;
                    for (let i = msgIndex - 1; i >= 0; i--) {
                      if (messages[i].role === 'user') {
                        prevUserMsg = messages[i];
                        break;
                      }
                    }

                    if (!prevUserMsg) return;

                    if (onRevertConversation) {
                      onRevertConversation(messageId, message.timestamp);
                    }

                    if (onSendMessage && prevUserMsg.rawRequest) {
                      setTimeout(() => {
                        const rawReq = prevUserMsg!.rawRequest || '';
                        const userContentMatch = rawReq.match(
                          /<zen-user-content>\n?([\s\S]*?)\n?<\/zen-user-content>/,
                        );

                        let contentToSend: string;
                        let shouldSkipLogic: boolean;

                        if (userContentMatch) {
                          contentToSend = userContentMatch[1];
                          shouldSkipLogic = false;
                        } else {
                          contentToSend = rawReq;
                          shouldSkipLogic = true;
                        }

                        onSendMessage(
                          contentToSend,
                          prevUserMsg!.uploadedFiles,
                          undefined,
                          undefined,
                          shouldSkipLogic,
                        );
                      }, 100);
                    }
                  }}
                />
              );
            });

            const isToolOnly = (m: Message) => {
              const blocks = parsedById.get(m.id)?.parsed?.contentBlocks;
              return m.role === 'assistant' && !m.isError && !!blocks?.length && blocks.every((bl: any) => bl.type === 'tool');
            };
            const output: React.ReactNode[] = [];
            let responseNo = 0;
            for (let start = 0; start < visibleMessages.length; ) {
              let stop = start;
              while (stop < visibleMessages.length && isToolOnly(visibleMessages[stop])) stop++;
              if (stop - start < 2) {
                if (visibleMessages[start].role === 'assistant') responseNo++;
                output.push(rendered[start]);
                start++;
                continue;
              }
              const chain = visibleMessages.slice(start, stop);
              const items: ToolSectionItem[] = [];
              let reqTokens = 0;
              let resTokens = 0;
              chain.forEach((m) => {
                const messageIndex = messageNeighbors.indexById.get(m.id) ?? -1;
                let prev = messageIndex - 1;
                while (prev >= 0 && messages[prev].role !== 'user') prev--;
                reqTokens += messages[prev]?.token_usage ?? messages[prev]?.usage?.prompt_tokens ?? 0;
                resTokens += m.usage?.completion_tokens ?? m.token_usage ?? 0;
                parsedById.get(m.id)!.parsed!.actions.forEach((action: any, i: number) => {
                  const actionId = `${m.id}-action-${i}`;
                  items.push(
                    toToolSectionItem(action.type, actionId, {
                      failed: failedActions,
                      rejected: rejectedActions,
                      outputs: toolOutputs,
                      hasHistory: !!messageNeighbors.nextUser[messageIndex] || messages.some((x) => x.actionIds?.includes(actionId)),
                    }),
                  );
                });
              });
              const first = chain[0];
              let firstPrev = (messageNeighbors.indexById.get(first.id) ?? 0) - 1;
              while (firstPrev >= 0 && messages[firstPrev].role !== 'user') firstPrev--;
              output.push(
                <ToolSection
                  key={`chain-${first.id}`}
                  items={items}
                  bar={
                    <MessageBar
                      responseNumber={responseNo + 1}
                      message={first}
                      previousUserMessage={messages[firstPrev] ?? null}
                      allMessages={messages}
                      onRevertConversation={onRevertConversation}
                      range={{ label: `[${responseNo + 1}] -> [${responseNo + chain.length}]`, reqTokens, resTokens }}
                    />
                  }
                >
                  {rendered.slice(start, stop).map((node) =>
                    node ? React.cloneElement(node as React.ReactElement<any>, { inToolChain: true }) : node,
                  )}
                </ToolSection>,
              );
              responseNo += chain.length;
              start = stop;
            }
            return output;
          })()}

          {(() => {
            const lastMessage = visibleMessages[visibleMessages.length - 1];
            const isRenderingThinking =
              lastMessage && lastMessage.role === 'assistant' && isProcessing;

            if (!isRenderingThinking) {
              return null;
            }

            return null;
          })()}

          {hasUnexecutedAutoActions && onContinue && <ContinueTaskButton onContinue={onContinue} />}

          {isContinuing && <ContinuingIndicator />}

          {isProcessing && <WaitingIndicator isGenerating={!!pendingMessage?.content} />}

          <QueuedMessages />
          <OtherAgentsActivity />

          <div ref={messagesEndRef} />
          <style>{`
        .chat-body-scroll::-webkit-scrollbar {
          width: 13px;
          height: 4px;
        }
        .chat-body-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .chat-body-scroll::-webkit-scrollbar-thumb {
          background: rgb(106, 122, 154, 0.4);
          border-radius: 4px;
          min-height: 48px;
        }
        .chat-body-scroll::-webkit-scrollbar-thumb:hover {
          background: rgb(106, 122, 154, 0.6);
        }
      `}</style>
        </>
      )}
    </div>
  );
};

export default ChatBodyInternal;
