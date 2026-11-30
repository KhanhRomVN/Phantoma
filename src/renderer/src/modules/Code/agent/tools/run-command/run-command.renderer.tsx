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
import { TagHeader } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { ActionBar } from '@renderer/modules/Code/shared/zen/zen-bridge';

import { ErrorBlock } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { ToolAction } from '@renderer/modules/Code/shared/zen/zen-bridge';
import {
  TERMINAL_STATUS,
  TerminalStatus,
  TOOL_ACTION_TYPES,
} from '@renderer/modules/Code/shared/zen/zen-bridge';
import { Message } from '@renderer/modules/Chat/types';
import { TerminalBlock } from '@renderer/components/common/TerminalBlock';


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
  dangerousCommand?: {
    actionId: string;
    commandText: string;
    folderPath?: string;
    reason: string;
  };
  onProceedDangerousCommand?: (actionId: string) => void;
  onCancelDangerousCommand?: (actionId: string) => void;
  moduleId?: string | null;
}

export const RunCommandRenderer: React.FC<RunCommandRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isRejected: isRejectedProp,
  isActiveGroup,
  toolOutputs,
  terminalStatus,
  nextUserMessage,
  conversationId,
  onToolClick,
  dangerousCommand,
  onProceedDangerousCommand,
  onCancelDangerousCommand,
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
  const isLoading = isActionClicked && (!hasOutput || isTerminalBusy);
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
      <TagHeader
        title={
          <div className="flex items-center gap-2 text-xs text-text-primary flex-1">
            <span className="font-semibold opacity-80 shrink-0">
              {getToolLabel('run_command', moduleId)}
            </span>
            {folderName && (
              <>
                <img
                  src={getFolderIconPath(folderPath)}
                  alt=""
                  style={{ width: '14px', height: '14px', flexShrink: 0 }}
                />
                <span className="font-medium opacity-80 font-mono text-[11px] shrink-0">
                  {folderName}
                </span>
              </>
            )}
            {isCompleted && executionTime && (
              <span className="opacity-50 text-[10px] text-text-secondary shrink-0">
                {executionTime}
              </span>
            )}
            {isTerminalBusy && (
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
                  'flex items-center justify-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-semibold h-6 uppercase ml-auto shrink-0 cursor-pointer transition-colors',
                  'bg-error/10 border border-error/30 text-error hover:bg-error hover:text-text-primary active:bg-error/80',
                )}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <rect x="6" y="6" width="12" height="12" />
                </svg>
                Finalize
              </button>
            )}
          </div>
        }
        statusColor={
          isRejected
            ? 'rgb(255, 45, 85)'
            : isCompleted
              ? 'rgb(48, 209, 88)'
              : isTerminalBusy || (isActionClicked && !outputData)
                ? 'rgb(255, 159, 10)'
                : 'rgb(106, 122, 154)'
        }
        isError={isRejected}
        isWaitingApproval={!!isActiveGroup && !isCompleted && !isTerminalBusy}
        toolType="run_command"
        isPartial={isTerminalBusy}
        path={displayFolderPath}
        compactPath
        onPathClick={(clickedPath) => {
          electronWidgetBridge.postMessage({
            command: 'openFile',
            path: isRelativePath && rootPath ? `${rootPath}/${clickedPath}` : clickedPath,
          });
        }}
        onClick={() => {
          if (isCompleted || hasOutput) setIsCollapsed((v) => !v);
        }}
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
          {dangerousCommand && !isCompleted && (
            <div className="mt-2 px-2.5 py-2 rounded-lg flex flex-wrap items-center gap-2 bg-warn/5 border border-warn/25">
              <div className="flex items-start gap-2 flex-auto min-w-[200px]">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="shrink-0 mt-px text-warn"
                >
                  <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
                  <path d="M12 8v4" />
                  <path d="M12 16h.01" />
                </svg>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] leading-normal text-text-primary opacity-85">
                    Lệnh có thể phá hủy: <strong>{dangerousCommand.reason}</strong>
                  </span>
                  <span className="text-[10.5px] text-text-secondary opacity-70">
                    Review kỹ trước khi chạy.
                  </span>
                </div>
              </div>
              <div className="flex gap-1.5 ml-auto">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCancelDangerousCommand?.(dangerousCommand.actionId);
                  }}
                  className="px-2.5 h-6 rounded-md bg-text-secondary/10 text-text-secondary text-[11px] font-semibold cursor-pointer border border-text-secondary/30 hover:bg-text-secondary/20 hover:text-text-primary active:bg-text-secondary/30 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onProceedDangerousCommand?.(dangerousCommand.actionId);
                  }}
                  className="px-2.5 h-6 rounded-md bg-warn/10 text-warn text-[11px] font-semibold cursor-pointer border border-warn/30 hover:bg-warn hover:text-text-primary active:bg-warn/80 transition-colors"
                >
                  Accept risk
                </button>
              </div>
            </div>
          )}

          {!dangerousCommand && !isTerminalBusy && !isCompleted && (
            <ActionBar
              action={action}
              messageId={messageId}
              actionIndex={actionIndex}
              hasError={hasValidationError}
              isCompleted={isCompleted}
              isLoading={isLoading}
              onAction={(_e, type) => {
                if (!isCompleted && !isLoading) {
                  onToolClick(
                    {
                      ...action,
                      params: { ...action.params, terminal_id: terminalId },
                    },
                    messageId,
                    actionIndex,
                    type,
                  );
                }
              }}
            />
          )}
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
