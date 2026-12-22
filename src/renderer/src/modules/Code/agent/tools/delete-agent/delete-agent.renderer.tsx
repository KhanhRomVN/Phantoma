// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import React from 'react';

// ── Stores ──
import { useWorkflowStore } from '../../stores/workflow.store';

// ── Utils ──
import { cn } from '@renderer/utils/cn';
import { getToolLabel } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { getNextUserMessage } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { ToolRow } from '../shared/tool-row';
import { ErrorBlock } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { BaseRendererProps } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ─── Functions ───────────────────────────────────────────────────────────────
const humanizeAgentId = (id: string): string =>
  id
    .split('_')
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(' ');

// ─── Component ───────────────────────────────────────────────────────────────
const DeleteAgentRenderer: React.FC<BaseRendererProps> = ({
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
  const { agent_id: agentId = '', _validationError: validationError } = action.params || {};

  const actionId = `${messageId}-action-${actionIndex}`;
  const outputEntry = toolOutputs?.[actionId];
  const output = outputEntry?.output || '';
  const isError = !!outputEntry?.isError || !!validationError || output.includes('Error -');
  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);
  const isCompleted = !!outputEntry || isActionClicked || isError || !!nextUserMessage;
  const isDeleting = isActionClicked && !outputEntry;

  // ── Store ──
  const target = useWorkflowStore((s) => s.agents.find((a) => a.id === agentId));

  // ── Derived ──
  const targetName = target?.name ?? (humanizeAgentId(agentId) || 'unknown');

  // ── Render ──
  return (
    <div className={cn('flex flex-col gap-1.5 pb-1', isLastItemInList ? 'mb-0' : 'mb-0.5')}>
      <ToolRow
        toolIcon="agent-delete"
        name={getToolLabel('delete_agent', moduleId)}
        value={targetName}
        subText={isDeleting ? 'Deleting...' : undefined}
        tone={isError ? 'error' : isCompleted ? 'danger' : 'pending'}
        isPartial={isDeleting}
        tooltip={agentId}
      />

      {isError && (
        <ErrorBlock
          content={output || validationError || 'Delete agent failed'}
          compact={true}
          maxHeight="300px"
        />
      )}
    </div>
  );
};

export default DeleteAgentRenderer;
