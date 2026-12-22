// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import React from 'react';

// ── UI ──
import { ArrowRight } from 'lucide-react';

// ── Utils ──
import { cn } from '@renderer/utils/cn';

// ── Constants ──
import { getToolLabel } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Utils ──
import { getNextUserMessage } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Components ──
import { ToolRow } from '../shared/tool-row';
import { ErrorBlock } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { BaseRendererProps } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { useWorkflowAgentSync } from '@renderer/modules/Code/shared/zen/zen-bridge';

import { getAgentFavicon } from '../../../shared/constants/workspace-agents.constants';
import { focusAgentPanel } from '../../services/agent-panel.service';
import { EMPTY_AGENT_CONFIG, useWorkflowStore } from '../../stores/workflow.store';
import { MarkdownRenderer } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ─── Functions ───────────────────────────────────────────────────────────────
const humanizeAgentId = (id: string): string =>
  id
    .split('_')
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(' ');

// ─── Component ───────────────────────────────────────────────────────────────
const SendMessageRenderer: React.FC<BaseRendererProps> = ({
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
  const [isCollapsed, setIsCollapsed] = React.useState(true);

  const {
    agent_id: agentId = '',
    message = '',
    _validationError: validationError,
  } = action.params || {};

  const actionId = `${messageId}-action-${actionIndex}`;
  const outputEntry = toolOutputs?.[actionId];
  const output = outputEntry?.output || '';
  const isError = !!outputEntry?.isError || !!validationError;
  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);
  const isCompleted = !!outputEntry || isActionClicked || isError || !!nextUserMessage;
  const isSending = isActionClicked && !outputEntry;
  const hasMessage = typeof message === 'string' && message.length > 0;

  const workflowSync = useWorkflowAgentSync();
  const senderId = workflowSync?.agentId ?? 'orchestrator';

  // ── Store ──
  const sender = useWorkflowStore((s) => s.agents.find((a) => a.id === senderId));
  const target = useWorkflowStore((s) => s.agents.find((a) => a.id === agentId));
  const config = useWorkflowStore((s) => s.configs[agentId] ?? EMPTY_AGENT_CONFIG);

  // ── Derived ──
  const senderName = sender?.name ?? humanizeAgentId(senderId);
  const targetName = target?.name ?? (humanizeAgentId(agentId) || 'unknown');
  const providerId = config.model?.providerId ?? config.model?.provider_id;
  const modelId = config.model?.modelId ?? config.model?.id;
  const email = config.account?.email ?? config.account?.accountId ?? config.account?.id;
  const faviconUrl = getAgentFavicon(providerId);
  const modelLabel = providerId && modelId ? `${providerId}/${modelId}` : 'no model';
  const modelLine = [modelLabel, email].filter(Boolean).join(' ');

  // ── Render ──
  return (
    <div className={cn('flex flex-col gap-1.5 pb-1', isLastItemInList ? 'mb-0' : 'mb-0.5')}>
      <ToolRow
        toolIcon="mail"
        name={getToolLabel('send_message', moduleId)}
        value={
          <>
            <span style={{ color: sender?.color }}>{senderName}</span>
            <ArrowRight size={12} style={{ display: 'inline', margin: '0 4px', opacity: 0.6 }} />
            <span style={{ color: target?.color }}>{targetName}</span>
          </>
        }
        branch
        subPath={modelLine}
        onSubPathClick={() => focusAgentPanel(agentId)}
        subText={isSending ? 'Sending...' : undefined}
        tone={isError ? 'error' : isCompleted ? 'success' : 'pending'}
        isPartial={isSending}
        trailing={
          faviconUrl ? (
            <img
              src={faviconUrl}
              alt=""
              draggable={false}
              style={{ width: 12, height: 12, borderRadius: 2 }}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          ) : undefined
        }
        onClick={hasMessage && !isError ? () => setIsCollapsed((v) => !v) : undefined}
      />

      {isError ? (
        <ErrorBlock
          content={output || validationError || 'Send message failed'}
          compact={true}
          maxHeight="300px"
        />
      ) : (
        hasMessage &&
        !isCollapsed && (
          <div
            className="max-h-[320px] overflow-y-auto mt-0.5 pl-3 pr-2.5 py-1.5 bg-card-background rounded-r-[4px] rounded-l-[1px] border-0 outline-none"
            style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(128,128,128,0.4) transparent' }}
          >
            <MarkdownRenderer content={message} />
          </div>
        )
      )}
    </div>
  );
};

export default SendMessageRenderer;
