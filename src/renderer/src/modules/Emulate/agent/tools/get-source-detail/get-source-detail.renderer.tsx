import React from 'react';
import { cn } from '@renderer/utils/cn';

// ── Constants ──
import { getToolLabel } from '@renderer/components/Widgets/Zen/features/chat/registries/tag.registry';

// ── Types ──
import { BaseRendererProps } from '@renderer/components/Widgets/Zen/features/chat/types/renderer.types';

// ── Utils ──
import { getFileIconPath } from '@renderer/utils/file-icon';

// ── Components ──
import { ToolRow } from '@renderer/modules/Code/agent/tools/shared/tool-row';
import ErrorBlock from '@renderer/components/Widgets/Zen/features/chat/tools/error/ErrorBlock';

export const GetSourceDetailRenderer: React.FC<BaseRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
}) => {
  const [isCollapsed, setIsCollapsed] = React.useState(false);

  const actionId = `${messageId}-action-${actionIndex}`;
  const filepath = action.params.filepath || '';
  const filename = filepath.split('/').pop() || filepath;
  const output = toolOutputs?.[actionId]?.output;
  const isError = !!toolOutputs?.[actionId]?.isError;
  const errorMessage = isError ? output || '' : '';

  const isCompleted = Boolean(isActionClicked || isError || (output && output.trim().length > 0));

  const fileIconPath = getFileIconPath(filename);

  return (
    <div className={cn('flex flex-col gap-1.5 pb-1', isLastItemInList ? 'mb-0' : 'mb-0.5')}>
      <ToolRow
        toolIcon="read"
        fileIcon={isCompleted && !isError && filename ? fileIconPath : undefined}
        name={getToolLabel('get_source_detail')}
        value={isCompleted && !isError ? filename : undefined}
        branch
        subPath={filepath || undefined}
        tone={isError ? 'error' : isCompleted ? 'success' : 'pending'}
        isPartial={!isCompleted}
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
