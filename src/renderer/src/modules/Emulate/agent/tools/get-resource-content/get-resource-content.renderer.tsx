import React from 'react';
import { cn } from '@renderer/utils/cn';

// ── Constants ──
import { getToolLabel } from '@renderer/components/Widgets/Zen/features/chat/registries/tag.registry';

// ── Types ──
import { BaseRendererProps } from '@renderer/components/Widgets/Zen/features/chat/types/renderer.types';

// ── Utils ──
import { getNextUserMessage } from '@renderer/components/Widgets/Zen/features/chat/utils/message_navigator';
import { getFileIconPath } from '@renderer/utils/file-icon';

// ── Components ──
import { ToolRow } from '@renderer/modules/Code/agent/tools/shared/tool-row';
import ErrorBlock from '@renderer/components/Widgets/Zen/features/chat/tools/error/ErrorBlock';

export const GetResourceContentRenderer: React.FC<BaseRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
  allMessages,
}) => {
  const [isCollapsed, setIsCollapsed] = React.useState(false);

  const actionId = `${messageId}-action-${actionIndex}`;
  const rawFilename = action.params.filename || '';
  const displayName = rawFilename || '';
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
    lineRangeText = `${startLine}-${endLine}`;
  } else if (startLine !== undefined && startLine > 0) {
    lineRangeText = `${startLine}+`;
  } else if (endLine !== undefined && endLine > 0) {
    lineRangeText = `1-${endLine}`;
  } else if (isCompleted && outputContent) {
    const outputLineCount = outputContent.split('\n').length;
    lineRangeText = `0-${outputLineCount}`;
  }

  const fileIconPath = getFileIconPath(rawFilename);

  return (
    <div className={cn('flex flex-col gap-1.5 pb-1', isLastItemInList ? 'mb-0' : 'mb-0.5')}>
      <ToolRow
        toolIcon="read"
        fileIcon={displayName ? fileIconPath : undefined}
        name={getToolLabel('get_resource_content')}
        value={displayName}
        branch
        subPath={rawFilename || undefined}
        subText={lineRangeText || undefined}
        tone={isError ? 'error' : isCompleted ? 'success' : 'pending'}
        isPartial={isPartial}
        onClick={() => setIsCollapsed((v) => !v)}
        trailing={
          <span
            className={`codicon codicon-chevron-${isCollapsed ? 'right' : 'down'}`}
            style={{ fontSize: '10px', opacity: 0.5 }}
          />
        }
      />

      {isError && errorMessage && (
        <ErrorBlock content={errorMessage} compact={true} maxHeight="300px" />
      )}
    </div>
  );
};
