// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import React from 'react';

// ── Utils ──
import { cn } from '@renderer/utils/cn';
import { getToolLabel } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { getNextUserMessage } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { ToolRow } from '@renderer/components/ToolCallItem';
import { ErrorBlock } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { BaseRendererProps } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ─── Functions ───────────────────────────────────────────────────────────────
const parseTaskCount = (output: string): number | null => {
  try {
    const parsed = JSON.parse(output.slice(output.indexOf('\n') + 1));
    return Array.isArray(parsed?.tasks) ? parsed.tasks.length : null;
  } catch {
    return null;
  }
};

// ─── Component ───────────────────────────────────────────────────────────────
const TaskToolRendererBase: React.FC<BaseRendererProps> = ({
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
  const params = action.params || {};
  const validationError = params._validationError;

  const actionId = `${messageId}-action-${actionIndex}`;
  const outputEntry = toolOutputs?.[actionId];
  const output = outputEntry?.output || '';
  const isError =
    !!outputEntry?.isError ||
    !!validationError ||
    output.split('\n')[0].includes('Result: Error - ');
  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);
  const isCompleted = !!outputEntry || isActionClicked || isError || !!nextUserMessage;
  const isRunning = isActionClicked && !outputEntry;

  const target = params.title || params.task_id || params.status || '';
  const taskCount =
    action.type === 'list_tasks' && isCompleted && !isError ? parseTaskCount(output) : null;

  // ── Render ──
  return (
    <div className={cn('flex flex-col gap-1.5 pb-1', isLastItemInList ? 'mb-0' : 'mb-0.5')}>
      <ToolRow
        toolIcon="list"
        name={getToolLabel(action.type, moduleId)}
        value={target}
        subText={
          taskCount !== null ? `${taskCount} ${taskCount === 1 ? 'task' : 'tasks'}` : undefined
        }
        tone={isError ? 'error' : isCompleted ? 'success' : 'pending'}
        isPartial={isRunning}
        tooltip={target}
      />

      {isError && (
        <ErrorBlock
          content={output || validationError || 'Task tool failed'}
          compact={true}
          maxHeight="300px"
        />
      )}
    </div>
  );
};

export default TaskToolRendererBase;
