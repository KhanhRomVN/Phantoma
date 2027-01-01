// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import React from 'react';

// ── Utils ──
import { cn } from '@renderer/utils/cn';

// ── Hooks ──
import { useSettings } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { useCodeStore } from '../../../shared/stores/code.store';

// Services
import { electronWidgetBridge } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Constants ──

import { getToolLabel } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Types ──

// ── Utils ──

import { getFolderIconPath } from '@renderer/utils/file-icon';

// ── Components ──
import { ToolRow } from '@renderer/components/ToolCallItem';
import { ErrorBlock } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { ToolAction } from '@renderer/modules/Code/shared/zen/zen-bridge';
import {
  TERMINAL_STATUS,
  TerminalStatus,
  TOOL_ACTION_TYPES,
} from '@renderer/modules/Code/shared/zen/zen-bridge';
import { Message } from '@renderer/modules/Chat/types';
import { TerminalBlock } from '@renderer/components/block/TerminalBlock';

interface RunCommandRendererProps {
  action: ToolAction;
  actionIndex: number;
  messageId: string;
  isActionClicked: boolean;
  isRejected?: boolean;
  isActiveGroup?: boolean;
  isLastMessage?: boolean;
  toolOutputs?: Record<string, { output: string; isError: boolean; terminalId?: string }>;
  terminalStatus?: Record<string, TerminalStatus>;
  nextUserMessage?: Message;
  conversationId?: string;
  onToolClick: (
    action: ToolAction,
    messageId: string,
    index: number,
    type: (typeof TOOL_ACTION_TYPES)[keyof typeof TOOL_ACTION_TYPES],
  ) => void;
  moduleId?: string | null;
}

export const RunCommandRenderer: React.FC<RunCommandRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isRejected: isRejectedProp,
  toolOutputs,
  terminalStatus,
  nextUserMessage,
  conversationId,
  moduleId,
}) => {
  // ── Derived ──
  const [isCollapsed, setIsCollapsed] = React.useState(false);
  const [isRejectedLocal, setIsRejectedLocal] = React.useState(false);
  const [storedOutput, setStoredOutput] = React.useState<string | null>(null);

  // ── Store ──
  const rootPath = useCodeStore(
    (s) => s.projects.find((p) => p.id === s.currentProjectId)?.path || '',
  );
  useSettings();

  // ── Derived ──
  const actionId = `${messageId}-action-${actionIndex}`;
  const outputData = toolOutputs?.[actionId];

  // Detect rejection from output message or local state
  const isRejectedFromOutput = outputData?.output?.includes('rejected by user');
  const isRejected = isRejectedProp || isRejectedLocal || isRejectedFromOutput;

  // Listen for markActionRejected window messages (fired by useToolExecution)
  React.useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (event.data?.command === 'markActionRejected' && event.data?.actionId === actionId) {
        setIsRejectedLocal(true);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [actionId]);

  // Check if action has validation error
  const hasValidationError = !!action.isError;

  const commandText = action.params.command || '';

  React.useEffect(() => {
    if (!nextUserMessage?.content || !commandText || storedOutput) return;
    const escaped = commandText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = new RegExp(
      `Output: \\[run_command for '${escaped}'.*?\\] .*?with "terminal_output-([a-f0-9-]+)"`,
    ).exec(nextUserMessage.content);
    if (!match?.[1]) return;
    const outputUuid = match[1];
    const handleMessage = (event: MessageEvent) => {
      const msg = event.data;
      if (msg.command === 'readTerminalOutputResult' && msg.outputUuid === outputUuid) {
        if (msg.content) setStoredOutput(msg.content);
        window.removeEventListener('message', handleMessage);
      }
    };
    window.addEventListener('message', handleMessage);
    electronWidgetBridge.postMessage({
      command: 'readTerminalOutput',
      chatUuid: conversationId || '',
      outputUuid,
      requestId: `read-terminal-${outputUuid}`,
    });
    return () => window.removeEventListener('message', handleMessage);
  }, [nextUserMessage?.id, commandText, storedOutput]);

  const folderPath = action.params.folder_path || action.params.cwd || rootPath || '';

  // Determine if folderPath is within workspace (relative) or outside (system path)
  const isRelativePath = rootPath && folderPath.startsWith(rootPath);
  const displayFolderPath = isRelativePath
    ? folderPath.substring(rootPath.length).replace(/^\//, '') || '.'
    : folderPath;
  const folderName = folderPath ? folderPath.split('/').filter(Boolean).pop() || folderPath : '';

  let extractedOutput: string | undefined;
  if (!outputData?.output && nextUserMessage?.content) {
    if (commandText) {
      const escaped = commandText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const match = new RegExp(
        `Output: \\[run_command for '${escaped}'.*?\\][^\\n]*\\n\\s*\`\`\`\\n([\\s\\S]*?)\\n\\s*\`\`\``,
      ).exec(nextUserMessage.content);
      if (match?.[1]) extractedOutput = match[1];
    }
  }

  const terminalId = (outputData as any)?.terminalId || action.params.terminal_id;
  const hasOutput = !!outputData || !!extractedOutput || !!storedOutput;
  const isTerminalBusy =
    !isRejected &&
    (hasOutput
      ? terminalStatus?.[terminalId] === TERMINAL_STATUS.RUNNING
      : terminalId
        ? terminalStatus?.[terminalId] === TERMINAL_STATUS.RUNNING ||
          (isActionClicked && terminalStatus?.[terminalId] === undefined)
        : isActionClicked);
  const isCompleted = hasOutput && !isTerminalBusy;

  // Calculate execution time (if completed)
  const [executionTime, setExecutionTime] = React.useState<string>('');
  React.useEffect(() => {
    if (isCompleted && outputData) {
      setExecutionTime('');
    }
  }, [isCompleted, outputData]);

  // ── Render ──
  return (
    <div className="flex flex-col gap-1.5 pb-1 mb-0.5">
      <ToolRow
        toolIcon="terminal"
        fileIcon={folderName ? getFolderIconPath(folderPath) : undefined}
        name={getToolLabel('run_command', moduleId)}
        value={folderName}
        branch
        subPath={displayFolderPath || undefined}
        onSubPathClick={() =>
          electronWidgetBridge.postMessage({
            command: 'openFile',
            path: isRelativePath && rootPath ? `${rootPath}/${displayFolderPath}` : folderPath,
          })
        }
        subText={isCompleted && executionTime ? executionTime : undefined}
        tone={isRejected ? 'error' : isCompleted ? 'success' : 'pending'}
        isPartial={isTerminalBusy}
        tooltip={folderPath}
        onClick={() => {
          if (isCompleted || hasOutput) setIsCollapsed((v) => !v);
        }}
        trailing={
          isTerminalBusy ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                electronWidgetBridge.postMessage({
                  command: 'closeTerminal',
                  actionId,
                  terminalId,
                });
              }}
              title="Finalize output, kill process and delete terminal"
              className={cn(
                'flex items-center justify-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-semibold h-6 uppercase shrink-0 cursor-pointer transition-colors',
                'bg-error/10 border border-error/30 text-error hover:bg-error hover:text-text-primary active:bg-error/80',
              )}
            >
              Finalize
            </button>
          ) : undefined
        }
      />

      {isCollapsed ? (
        <div
          onClick={() => setIsCollapsed(false)}
          className="font-mono text-xs text-text-primary py-1.5 px-2.5 bg-background border border-border rounded-md whitespace-pre-wrap break-all overflow-hidden cursor-pointer leading-[1.5]"
          style={{
            display: '-webkit-box',
            WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical',
          }}
        >
          {commandText}
        </div>
      ) : isRejected ? (
        <TerminalBlock
          logs=""
          initialCommand={action.params.command}
          cwd={action.params.cwd || rootPath}
          rejectedOutline
        />
      ) : (
        <>
          <TerminalBlock
            logs={outputData?.output || extractedOutput || storedOutput || ''}
            initialCommand={action.params.command}
            cwd={action.params.cwd || rootPath}
            onInput={
              isTerminalBusy
                ? (data: any) => {
                    if (terminalId)
                      electronWidgetBridge.postMessage({
                        command: 'terminalInput',
                        terminalId,
                        data,
                      });
                  }
                : undefined
            }
          />
        </>
      )}
      {hasValidationError && action.errorMessage && (
        <ErrorBlock
          content={`Validation Error: ${action.errorMessage}`}
          compact={true}
          maxHeight="300px"
        />
      )}
    </div>
  );
};
