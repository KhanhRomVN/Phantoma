/**
 * ------------------------------------------------------------------
 * MessageBar
 * ------------------------------------------------------------------
 * Hiển thị thống kê sử dụng token và số phản hồi.
 * Hỗ trợ xem nội dung thô (request/response) và parse debug info.
 * Retry/Revert với revert-preview drawer khi có file changes.
 * ------------------------------------------------------------------
 */

import React from 'react';
import { createPortal } from 'react-dom';
import { Braces, Download, RotateCw, Undo2, Upload, X } from 'lucide-react';
import { cn } from '@renderer/utils/cn';

import { Message } from '../../../types/message.types';
import type { RevertFileEntry, RevertGroupKey } from '../../../types/revert.types';
import { buildRevertPreview } from '../../../utils/revert_preview_builder';

import CodeBlock from '@renderer/components/common/CodeBlock';
import RevertConfirmModal from '../revert/RevertConfirmModal';
import RevertPreviewModal from '../revert/RevertPreviewModal';

const buildParseDebugLog = (info: NonNullable<Message['parseDebugInfo']>): string => {
                    const lines: string[] = [];

                    lines.push('='.repeat(60));
                    lines.push('RESPONSE PARSE DEBUG LOG');
                    lines.push('='.repeat(60));
                    lines.push('');

                    lines.push('📊 SUMMARY');
                    lines.push('-'.repeat(60));
                    lines.push(`Total Tool Actions: ${info.totalActions}`);
                    lines.push(`Successful: ${info.successfulActions}`);
                    lines.push(`Failed: ${info.failedActions}`);

                    if (info.contentBlocks && info.contentBlocks.length > 0) {
                      lines.push('');
                      lines.push(`Total Content Blocks: ${info.contentBlocks.length}`);
                      if (info.contentBlockStats) {
                        lines.push('Block Types:');
                        Object.entries(info.contentBlockStats).forEach(([type, count]) => {
                          lines.push(`  - ${type}: ${count}`);
                        });
                      }
                    }
                    lines.push('');

                    if (info.parseError) {
                      lines.push('❌ PARSE ERROR');
                      lines.push('-'.repeat(60));
                      lines.push(`Message: ${info.parseError.message}`);
                      lines.push('');
                      lines.push('Raw Content (first 500 chars):');
                      lines.push(info.parseError.rawContent);
                      lines.push('');
                    }

                    if (info.contentBlocks && info.contentBlocks.length > 0) {
                      lines.push('📄 CONTENT BLOCKS');
                      lines.push('-'.repeat(60));

                      info.contentBlocks.forEach((block) => {
                        const typeIcon =
                          block.type === 'thinking'
                            ? '💭'
                            : block.type === 'markdown'
                              ? '📝'
                              : block.type === 'code'
                                ? '💻'
                                : block.type === 'tool'
                                  ? '🔧'
                                  : block.type === 'question'
                                    ? '❓'
                                    : '📦';

                        lines.push('');
                        lines.push(`[${block.index + 1}] ${typeIcon} ${block.type.toUpperCase()}`);
                        lines.push(`    Content Length: ${block.contentLength} chars`);

                        if (block.language) {
                          lines.push(`    Language: ${block.language}`);
                        }
                        if (block.actionIndex !== undefined) {
                          lines.push(`    Linked to Action: #${block.actionIndex + 1}`);
                        }
                      });

                      lines.push('');
                    }

                    if (info.actions.length > 0) {
                      lines.push('🔧 TOOL ACTION DETAILS');
                      lines.push('-'.repeat(60));

                      info.actions.forEach((action, idx) => {
                        const statusIcon = action.status === 'success' ? '✅' : '❌';
                        lines.push('');
                        lines.push(`[${idx + 1}] ${statusIcon} ${action.type.toUpperCase()}`);
                        lines.push(`    Status: ${action.status}`);

                        if (action.errorMessage) {
                          lines.push(`    Error: ${action.errorMessage}`);
                        }
                        if (action.errorCode) {
                          lines.push(`    Error Code: ${action.errorCode}`);
                        }

                        if (action.extractedParams && action.extractedParams.length > 0) {
                          lines.push('    Parameters:');
                          action.extractedParams.forEach((param) => {
                            const paramIcon = param.found ? '✓' : '✗';
                            const lengthInfo =
                              param.length !== undefined ? ` (${param.length} chars)` : '';
                            lines.push(`      ${paramIcon} ${param.name}${lengthInfo}`);
                          });
                        }

                        const paramEntries = Object.entries(action.params);
                        if (paramEntries.length > 0) {
                          lines.push('    Values:');
                          paramEntries.forEach(([key, value]) => {
                            if (value === null || value === undefined || value === '') {
                              lines.push(`      ${key}: <empty>`);
                            } else if (typeof value === 'string') {
                              const preview =
                                value.length > 100
                                  ? `${value.substring(0, 100)}... (${value.length} chars total)`
                                  : value;
                              lines.push(`      ${key}: ${preview}`);
                            } else {
                              lines.push(`      ${key}: ${JSON.stringify(value)}`);
                            }
                          });
                        }
                      });
                    }

                    lines.push('');
                    lines.push('='.repeat(60));
                    lines.push(`Generated at: ${new Date().toISOString()}`);
                    lines.push('='.repeat(60));

                    return lines.join('\n');
};

const formatTokenCount = (num: number): string => {
  if (num < 1000) return num.toString();
  const [value, unit] = num < 1_000_000 ? [num / 1000, 'K'] : [num / 1_000_000, 'M'];
  return `${value % 1 === 0 ? value.toFixed(0) : value.toFixed(1)}${unit}`;
};

const ICON_BUTTON =
  'inline-flex h-[22px] min-w-[22px] items-center justify-center rounded px-1 text-text-secondary opacity-70 hover:opacity-100 cursor-pointer';

// ─── Types ──────────────────────────────────────────────────────────────
interface MessageBarProps {
  responseNumber: number;
  message: Message;
  previousUserMessage: Message | null;
  /** All messages in the conversation — used to build revert preview. */
  allMessages?: Message[];
  onRetryRequest?: () => void;
  onRevertConversation?: (messageId: string, timestamp: number) => void;
  /** True khi response đang stream — dùng để hiển thị số token real-time. */
  isStreaming?: boolean;
  /** Provider có hỗ trợ regenerate/revert không. Mặc định true. */
  canRegenerate?: boolean;
  conversationId?: string;
  /** Ghi đè nhãn và token khi bar đại diện cho nhiều response */
  range?: { label: string; reqTokens: number; resTokens: number };
}

/**
 * MessageBar hiển thị thống kê sử dụng token và số phản hồi.
 */
export const MessageBar: React.FC<MessageBarProps> = ({
  responseNumber,
  message,
  previousUserMessage,
  allMessages,
  onRetryRequest,
  onRevertConversation,
  isStreaming: _isStreaming = false,
  canRegenerate = true,
  conversationId: _conversationId,
  range,
}) => {
  const [rawTab, setRawTab] = React.useState<'request' | 'response' | 'debug' | null>(null);
  const [showRetryModal, setShowRetryModal] = React.useState(false);
  const [showRevertDrawer, setShowRevertDrawer] = React.useState(false);
  const [revertFiles, setRevertFiles] = React.useState<RevertFileEntry[]>([]);

  const reqTokens =
    previousUserMessage?.token_usage ?? previousUserMessage?.usage?.prompt_tokens ?? 0;
  const resTokens = message.usage?.completion_tokens ?? message.token_usage ?? 0;

  // ── Handlers ──
  const handleRetryClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowRetryModal(true);
  };

  /**
   * Revert flow:
   * 1. Build preview từ allMessages + target messageId.
   * 2. Nếu không có file changes → revert thẳng (không cần confirm).
   * 3. Nếu có → mở Drawer để user review.
   */
  const handleRevertClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onRevertConversation) return;

    const targetId = previousUserMessage?.id ?? message.id;
    const targetTimestamp = previousUserMessage?.timestamp ?? message.timestamp;

    const preview = allMessages ? buildRevertPreview(allMessages, targetId) : [];

    if (preview.length === 0) {
      onRevertConversation(targetId, targetTimestamp);
      return;
    }

    setRevertFiles(preview);
    setShowRevertDrawer(true);
  };

  const handleConfirmRetry = () => {
    if (onRetryRequest) onRetryRequest();
  };

  const handleConfirmRevert = () => {
    if (!onRevertConversation) return;
    const targetId = previousUserMessage?.id ?? message.id;
    const targetTimestamp = previousUserMessage?.timestamp ?? message.timestamp;
    onRevertConversation(targetId, targetTimestamp);
  };

  const handleFileClick = (filePath: string, _groupKey: RevertGroupKey) => {
    const api = (window as any).api;
    if (api?.fs?.readFile) {
      api.fs.readFile(filePath).catch(() => {
        // Ignore read errors in preview — file có thể đã bị xoá.
      });
    }
  };

  const rawContent =
    rawTab === 'request'
      ? previousUserMessage?.rawRequest
      : rawTab === 'response'
        ? message.rawResponse
        : message.parseDebugInfo && buildParseDebugLog(message.parseDebugInfo);

  return (
    <div>
      <div className="flex items-center gap-3 py-1.5 font-mono text-[11px] text-text-secondary select-none">
        <span>{range?.label ?? `[${responseNumber}]`}</span>
        <span className="inline-flex items-center gap-1" title="Request tokens">
          <Upload size={13} />
          {formatTokenCount(range?.reqTokens ?? reqTokens)}
        </span>
        <span className="inline-flex items-center gap-1" title="Response tokens">
          <Download size={13} />
          {formatTokenCount(range?.resTokens ?? resTokens)}
        </span>
        <span aria-hidden className="min-w-0 flex-1 overflow-hidden whitespace-nowrap opacity-40">
          {'-'.repeat(500)}
        </span>
        <div className="flex items-center gap-0.5">
          <button className={ICON_BUTTON} title="Raw" onClick={() => setRawTab('request')}>
            <Braces size={14} />
          </button>
          {onRevertConversation && canRegenerate && (
            <button className={ICON_BUTTON} title="Revert conversation to this point" onClick={handleRevertClick}>
              <Undo2 size={14} />
            </button>
          )}
          {onRetryRequest && previousUserMessage && canRegenerate && (
            <button className={ICON_BUTTON} title="Retry" onClick={handleRetryClick}>
              <RotateCw size={14} />
            </button>
          )}
        </div>
      </div>

      {rawTab &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[9998] bg-black/55 backdrop-blur-sm" onClick={() => setRawTab(null)} />
            <div className="fixed inset-x-0 bottom-0 z-[9999] flex h-[60%] flex-col border-t border-border bg-background">
              <div className="flex shrink-0 items-center gap-3 px-4 py-3 text-xs">
                <span className="text-[13px] font-semibold text-text-primary">Message {responseNumber}</span>
                {(['request', 'response', ...(message.parseDebugInfo ? ['debug' as const] : [])] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setRawTab(tab)}
                    className={cn(
                      'rounded px-2.5 py-0.5 capitalize cursor-pointer',
                      rawTab === tab ? 'bg-card-hover text-text-primary' : 'text-text-secondary',
                    )}
                  >
                    {tab}
                  </button>
                ))}
                <div className="flex-1" />
                <button className={ICON_BUTTON} title="Close" onClick={() => setRawTab(null)}>
                  <X size={14} />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
                {rawContent ? (
                  <CodeBlock code={rawContent} language={rawTab === 'debug' ? 'log' : 'text'} />
                ) : (
                  <div className="py-2 text-[11px] italic text-text-secondary">
                    Raw data not available for this message (may have been loaded from history before this feature was added).
                  </div>
                )}
              </div>
            </div>
          </>,
          document.body,
        )}

      {/* Retry Confirmation Modal */}
      <RevertConfirmModal
        isOpen={showRetryModal}
        onClose={() => setShowRetryModal(false)}
        onConfirm={handleConfirmRetry}
        title="Retry this request?"
        description="This will resend the request from this point. If there are messages after this one, they will be removed and any file changes from those messages will be reverted."
      />

      {/* Revert Confirmation Drawer (with file preview) */}
      <RevertPreviewModal
        isOpen={showRevertDrawer}
        onClose={() => setShowRevertDrawer(false)}
        onConfirm={handleConfirmRevert}
        files={revertFiles}
        onFileClick={handleFileClick}
      />
    </div>
  );
};

export default MessageBar;