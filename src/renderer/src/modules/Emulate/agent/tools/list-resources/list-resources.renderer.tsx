import React from 'react';
import { cn } from '@renderer/utils/cn';
import { getToolLabel } from '@renderer/components/Widgets/Zen/features/chat/registries/tag.registry';
import { ToolRow } from '@renderer/modules/Code/agent/tools/shared/tool-row';
import { BaseRendererProps } from '@renderer/components/Widgets/Zen/features/chat/types/renderer.types';
import TreeBlock, { parseResourceTable } from '@renderer/components/common/TreeBlock';
import ErrorBlock from '@renderer/components/Widgets/Zen/features/chat/tools/error/ErrorBlock';

export const ListResourcesRenderer: React.FC<BaseRendererProps> = ({
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
}) => {
  const [isCollapsed, setIsCollapsed] = React.useState(false);

  const actionId = `${messageId}-action-${actionIndex}`;
  const output = toolOutputs?.[actionId]?.output;
  const isError = !!toolOutputs?.[actionId]?.isError;
  const errorMessage = isError ? output || '' : '';

  const isCompleted = Boolean(isActionClicked || isError || (output && output.trim().length > 0));

  let resourceCount = 0;
  if (output && !isError) {
    const match = output.match(/Total:\s*(\d+)/);
    if (match) {
      resourceCount = parseInt(match[1], 10);
    }
  }

  return (
    <div className={cn('flex flex-col gap-1.5 pb-1', isLastItemInList ? 'mb-0' : 'mb-0.5')}>
      <ToolRow
        toolIcon="list"
        name={getToolLabel('list_resources')}
        subText={isCompleted && !isError && resourceCount > 0 ? `${resourceCount} resources` : undefined}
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

      {output && !isError && !isCollapsed && (
        <TreeBlock files={parseResourceTable(output)} maxHeight="400px" />
      )}
    </div>
  );
};
