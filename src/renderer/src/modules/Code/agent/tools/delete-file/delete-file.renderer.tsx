// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import React from 'react';

// ── Utils ──

// ── Constants ──
import { getToolLabel } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Types ──
import { getNextUserMessage } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { electronWidgetBridge } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ─── Functions ───────────────────────────────────────────────────────────────
const getDisplayPath = (fullPath: string, allPaths: string[]): string => {
  const sep = /[\/\\]/;
  const parts = fullPath.split(sep).filter(Boolean);
  if (parts.length === 0) return fullPath;
  for (let depth = 1; depth <= parts.length; depth++) {
    const candidate = parts.slice(-depth).join('/');
    const conflicts = allPaths.filter((p) => {
      const ps = p.split(sep).filter(Boolean);
      return ps.slice(-depth).join('/') === candidate && p !== fullPath;
    });
    if (conflicts.length === 0) return candidate;
  }
  return parts.join('/');
};

const collectConvFilePaths = (allMessages: any[]): string[] => {
  const paths: string[] = [];
  const filePathRegex = /<file_path>([\s\S]*?)<\/file_path>/g;
  for (const msg of allMessages) {
    if (msg.role !== 'assistant') continue;
    let m: RegExpExecArray | null;
    while ((m = filePathRegex.exec(msg.content)) !== null) {
      if (m[1].trim()) paths.push(m[1].trim());
    }
    filePathRegex.lastIndex = 0;
  }
  return paths;
};

const getFilename = (action: any): string => {
  if (action.type === 'run_command') {
    const id = action.params.terminal_id || '';
    const cmd = action.params.command || action.params.text || '';
    if (id && cmd) return `${id}: ${cmd.substring(0, 30)}${cmd.length > 30 ? '...' : ''}`;
    if (id) return id;
    return cmd.length > 50 ? cmd.substring(0, 50) + '...' : cmd;
  }
  const path = action.params.file_path || action.params.folder_path || action.params.path || '';
  return path.split('/').pop() || path || '';
};

import { BaseRendererProps } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Utils ──

import { getFileIconPath } from '@renderer/utils/file-icon';

// ── Components ──
import { ToolRow } from '@renderer/components/ToolCallItem';

import { ErrorBlock } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ─── Component ───────────────────────────────────────────────────────────────
/**
 * Renderer cho loại tool delete_file
 */
export const DeleteFileRenderer: React.FC<BaseRendererProps> = ({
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

  const rawPath =
    action.params.file_path ||
    action.params.folder_path ||
    action.params.path ||
    getFilename(action);

  const allPaths = React.useMemo(() => collectConvFilePaths(allMessages || []), [allMessages]);

  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);

  const isCompleted: boolean = Boolean(
    !!isActionClicked || !!toolOutputs?.[actionId] || !!nextUserMessage,
  );

  const isError = !!toolOutputs?.[actionId]?.isError;
  const errorMessage = isError ? toolOutputs?.[actionId]?.output || '' : '';

  const hasValidationError = !!action.isError;

  return (
    <div className={isLastItemInList ? 'pb-1' : 'pb-1 mb-0.5'}>
      <ToolRow
        toolIcon="delete"
        fileIcon={getFileIconPath(rawPath)}
        name={getToolLabel('delete_file', moduleId)}
        value={getDisplayPath(rawPath, allPaths) || '...'}
        branch
        subPath={rawPath}
        onSubPathClick={
          isError || !isCompleted
            ? () => {
                if (rawPath) electronWidgetBridge.postMessage({ command: 'openFile', path: rawPath });
              }
            : undefined
        }
        subText={isError ? 'Delete failed' : isCompleted ? undefined : 'Pending deletion'}
        tone={isError ? 'error' : isCompleted ? 'danger' : 'pending'}
        tooltip={rawPath}
      >
        {isError && <ErrorBlock content={errorMessage} compact={true} maxHeight="300px" />}

        {hasValidationError && action.errorMessage && (
          <ErrorBlock
            content={`Validation Error: ${action.errorMessage}`}
            compact={true}
            maxHeight="300px"
          />
        )}
      </ToolRow>
    </div>
  );
};
