// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import React from 'react';

// ── Utils ──

// ── Constants ──
import { getToolLabel } from '@renderer/modules/Code/shared/zen/zen-bridge';

// Services
import { electronWidgetBridge } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Types ──
import { BaseRendererProps } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Utils ──
import { getNextUserMessage } from '@renderer/modules/Code/shared/zen/zen-bridge';

import { getFileIconPath } from '@renderer/utils/file-icon';

// ── Components ──
import { ToolRow } from '@renderer/components/ToolCallItem';
import { ErrorBlock } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ─── Component ───────────────────────────────────────────────────────────────
export const ReadFileRenderer: React.FC<BaseRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
  allMessages,
  moduleId,
}) => {
  // ── Derived ──

  const actionId = `${messageId}-action-${actionIndex}`;
  const rawPath = action.params.file_path || action.params.path || action.params.symbol || '';
  const displayName = rawPath ? rawPath.split('/').pop() || rawPath : '';
  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);

  const isPartial = false;
  const isError = !!toolOutputs?.[actionId]?.isError;
  const errorMessage = isError ? toolOutputs?.[actionId]?.output || '' : '';

  const outputContent = toolOutputs?.[actionId]?.output || '';
  const hasOutput = outputContent && outputContent.trim().length > 0;

  const isCompleted = Boolean(
    !isPartial && (!!isActionClicked || isError || hasOutput || !!nextUserMessage),
  );

  // Calculate line range
  let lineRangeText: string | null = null;
  const startLine = action.params.start_line || action.params.startLine;
  const endLine = action.params.end_line || action.params.endLine;

  if (startLine !== undefined && endLine !== undefined && startLine > 0 && endLine > 0) {
    lineRangeText = `L${startLine} - L${endLine}`;
  } else if (startLine !== undefined && startLine > 0) {
    lineRangeText = `L${startLine}+`;
  } else if (endLine !== undefined && endLine > 0) {
    lineRangeText = `L1 - L${endLine}`;
  } else if (isCompleted && outputContent) {
    lineRangeText = `L1 - L${outputContent.split('\n').length}`;
  }

  const openFile = () => {
    if (rawPath) electronWidgetBridge.postMessage({ command: 'openFile', path: rawPath });
  };

  return (
    <div className={isLastItemInList ? 'pb-1' : 'pb-1 mb-0.5'}>
      <ToolRow
        toolIcon="read"
        fileIcon={getFileIconPath(rawPath)}
        name={getToolLabel('read_file', moduleId)}
        value={displayName}
        trailing={
          lineRangeText && (
            <span
              style={{
                padding: '1px 6px',
                borderRadius: '4px',
                fontSize: '10.5px',
                color: '#569cd6',
                background: 'color-mix(in srgb, #569cd6 18%, transparent)',
              }}
            >
              {lineRangeText}
            </span>
          )
        }
        onValueClick={openFile}
        branch
        subPath={rawPath || undefined}
        onSubPathClick={openFile}
        onClick={openFile}
        tone={isError ? 'error' : isCompleted ? 'success' : 'pending'}
        tooltip={rawPath}
      >
        {isError && errorMessage && (
          <ErrorBlock content={errorMessage} compact={true} maxHeight="300px" />
        )}
      </ToolRow>
    </div>
  );
};
