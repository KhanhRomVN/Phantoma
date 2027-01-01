// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import React from 'react';

// ── Components ──
import { FileContentModal } from '../../../shared/components/FileContentModal';

// ── Utils ──
import { cn } from '@renderer/utils/cn';

// ── Hooks ──
import { useSettings } from '@renderer/modules/Code/shared/zen/zen-bridge';

// Services
import { electronWidgetBridge } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Constants ──
import { getToolLabel } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Utils ──
import { getNextUserMessage } from '@renderer/modules/Code/shared/zen/zen-bridge';

import { getFileIconPath } from '@renderer/utils/file-icon';

// ── Components ──
import { ToolRow } from '@renderer/components/ToolCallItem';
import { ErrorBlock } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { MergedRendererProps } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Types ──

// ─── Component ───────────────────────────────────────────────────────────────
export const WriteToFileRenderer: React.FC<MergedRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
  allMessages,
  singleLineReviewActions,
  onConfirmSingleLineAction,
  onRejectSingleLineAction,
  firstUnclickedActionIndex,
}) => {
  // ── Derived ──
  useSettings();

  const [isModalOpen, setIsModalOpen] = React.useState(false);

  const actionId = `${messageId}-action-${actionIndex}`;
  const rawPath = action.params.file_path || action.params.path || '';
  const displayName = rawPath ? rawPath.split('/').pop() || rawPath : '';

  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);

  const isPartial = false;
  const isError = !!toolOutputs?.[actionId]?.isError;
  const errorMessage = isError ? toolOutputs?.[actionId]?.output || '' : '';

  const linesCount = action.params.content?.split('\n').length || 0;

  const isCompleted = Boolean(
    !isPartial && (!!isActionClicked || isError || !!toolOutputs?.[actionId] || !!nextUserMessage),
  );

  const shouldHideContent = false;

  const hasValidationError = !!action.isError;

  const handleOpenPreview = React.useCallback(() => {
    if (!rawPath) return;
    setIsModalOpen(true);
  }, [rawPath]);

  const handleClosePreview = React.useCallback(() => {
    setIsModalOpen(false);
  }, []);

  if (
    firstUnclickedActionIndex !== undefined &&
    actionIndex > firstUnclickedActionIndex &&
    !isActionClicked
  ) {
    return null;
  }

  // ── Render ──
  return (
    <div className={cn('flex flex-col gap-1.5 pb-1', isLastItemInList ? 'mb-0' : 'mb-0.5')}>
      <ToolRow
        toolIcon="write"
        fileIcon={getFileIconPath(rawPath)}
        name={getToolLabel('write_to_file')}
        value={displayName}
        branch
        subPath={rawPath}
        onSubPathClick={() => {
          if (rawPath) electronWidgetBridge.postMessage({ command: 'openFile', path: rawPath });
        }}
        subText={
          linesCount > 0 ? `+${linesCount} ${linesCount === 1 ? 'line' : 'lines'}` : undefined
        }
        tone={isError ? 'error' : isCompleted ? 'success' : 'pending'}
        tooltip={rawPath}
        onClick={handleOpenPreview}
        onValueClick={handleOpenPreview}
      />

      {/* Single-line review UI */}
      {!shouldHideContent &&
        singleLineReviewActions?.[actionId] &&
        (() => {
          const reviewContent = action.params.content || '';
          return (
            <div className="mt-2 flex flex-col gap-1.5">
              <textarea
                readOnly
                value={reviewContent}
                className="w-full min-h-[200px] max-h-[400px] py-2 px-2.5 font-mono text-[11px] leading-[1.5] text-text-primary bg-card-background border-[1.5px] border-dashed border-[#e5a100] rounded resize-y outline-none whitespace-pre-wrap break-all"
              />
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-[#e5a100] font-medium flex items-center gap-1">
                  <span className="codicon codicon-warning text-[11px]" />
                  Nội dung file bị dồn vào 1 dòng ({reviewContent.length} ký tự)
                </span>
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onRejectSingleLineAction?.(actionId);
                    }}
                    className="flex items-center gap-1 px-3 py-1 text-[11px] font-semibold rounded bg-error/10 border border-error/40 text-error hover:bg-error hover:text-text-primary active:bg-error/80 cursor-pointer transition-colors"
                  >
                    <span className="codicon codicon-close text-[11px]" />
                    Từ chối
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onConfirmSingleLineAction?.(actionId);
                    }}
                    className="flex items-center gap-1 px-3 py-1 text-[11px] font-semibold rounded bg-success/10 border border-success/40 text-success hover:bg-success hover:text-text-primary active:bg-success/80 cursor-pointer transition-colors"
                  >
                    <span className="codicon codicon-check text-[11px]" />
                    Xác nhận
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {!shouldHideContent && isError && errorMessage && (
        <ErrorBlock content={errorMessage} compact={true} maxHeight="300px" />
      )}

      {!shouldHideContent && hasValidationError && action.errorMessage && (
        <ErrorBlock
          content={`Validation Error: ${action.errorMessage}`}
          compact={true}
          maxHeight="300px"
        />
      )}

      <FileContentModal
        isOpen={isModalOpen}
        onClose={handleClosePreview}
        filePath={rawPath}
        newContent={action.params.content || ''}
        mode="content"
        newContentLabel="Nội dung write_to_file"
      />
    </div>
  );
};
