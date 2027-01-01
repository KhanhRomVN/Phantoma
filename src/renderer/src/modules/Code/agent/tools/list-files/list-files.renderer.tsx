// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import React from 'react';

// ── Utils ──

// ── Constants ──
import { getToolLabel } from '@renderer/modules/Code/shared/zen/zen-bridge';

// Services
import { electronWidgetBridge } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Utils ──
import { getNextUserMessage } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Components ──
import { ToolRow } from '@renderer/components/ToolCallItem';
import { Reveal } from '../shared/reveal';
import { BaseRendererProps } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { getFolderIconPath } from '@renderer/utils/file-icon';
import { ErrorBlock } from '@renderer/modules/Code/shared/zen/zen-bridge';
import TreeBlock from '@renderer/components/ui/Explore';
import { buildTreeFromPaths } from '@renderer/utils/tree-builder.util';

// ─── Component ───────────────────────────────────────────────────────────────
export const ListFilesRenderer: React.FC<BaseRendererProps> = ({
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

  const actionId = `${messageId}-action-${actionIndex}`;
  const rawPath = action.params.folder_path || action.params.path || '';
  const displayName = rawPath ? rawPath.split('/').pop() || rawPath : '';

  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);

  const isPartial = false;
  const isError = !!toolOutputs?.[actionId]?.isError;
  const errorMessage = isError ? toolOutputs?.[actionId]?.output || '' : '';

  const output = toolOutputs?.[actionId]?.output;

  let codeContent = '';
  let rawTreeData: any = null;

  if (Array.isArray(output)) {
    rawTreeData = output;
    codeContent = JSON.stringify(output, null, 2);
  } else {
    codeContent = typeof output === 'string' ? output : '';
  }

  const isCompleted = Boolean(
    !isPartial &&
    (!!isActionClicked ||
      isError ||
      (codeContent && codeContent.trim().length > 0) ||
      !!nextUserMessage),
  );

  let folderCount = 0;
  let fileCountFromListFiles = 0;

  if (!isError) {
    if (rawTreeData && Array.isArray(rawTreeData)) {
      const countNodes = (nodes: any[]): { files: number; folders: number } => {
        let files = 0;
        let folders = 0;
        for (const node of nodes) {
          if (node.type === 'file') {
            files++;
          } else if (node.type === 'folder' || node.type === 'directory') {
            folders++;
            if (node.children && Array.isArray(node.children)) {
              const childCounts = countNodes(node.children);
              files += childCounts.files;
              folders += childCounts.folders;
            }
          }
        }
        return { files, folders };
      };

      const counts = countNodes(rawTreeData);
      fileCountFromListFiles = counts.files;
      folderCount = counts.folders;
    } else if (codeContent) {
      const lines = codeContent.split('\n').filter((line) => line.trim());

      lines.forEach((line) => {
        const trimmed = line.trim();
        if (trimmed.endsWith('/')) {
          folderCount++;
        } else if (trimmed && !trimmed.startsWith('//')) {
          fileCountFromListFiles++;
        }
      });
    }
  }

  return (
    <div className={isLastItemInList ? 'pb-1' : 'pb-1 mb-0.5'}>
      <ToolRow
        toolIcon="list"
        fileIcon={getFolderIconPath(rawPath)}
        name={getToolLabel('list_files', moduleId)}
        value={displayName || '.'}
        branch
        subText={[
          rawPath,
          !isCompleted ? 'Pending approval' : '',
          isCompleted && !isError && codeContent && action.params.depth != null
            ? `depth ${action.params.depth}`
            : '',
          isCompleted && !isError && codeContent
            ? `${folderCount} ${folderCount === 1 ? 'folder' : 'folders'}`
            : '',
          isCompleted && !isError && codeContent
            ? `${fileCountFromListFiles} ${fileCountFromListFiles === 1 ? 'file' : 'files'}`
            : '',
        ]
          .filter(Boolean)
          .join(' · ')}
        tone={isError ? 'error' : isCompleted ? 'success' : 'pending'}
        tooltip={rawPath}
        onClick={() => setIsCollapsed((v) => !v)}
        trailing={
          <span
            className={`codicon codicon-chevron-${isCollapsed ? 'right' : 'down'}`}
            style={{ fontSize: '10px', opacity: 0.5 }}
          />
        }
      >
        {isError && errorMessage && (
          <ErrorBlock content={errorMessage} compact={true} maxHeight="300px" />
        )}
        {codeContent && !isError && (
          <Reveal open={!isCollapsed}>
            {(() => {
              const isEmpty = codeContent.includes('is empty (no files or folders inside)');

              if (isEmpty) {
                return (
                  <div className="mt-2 py-2 px-3 bg-card-background border border-border rounded text-[11px] text-text-secondary italic flex items-center gap-1.5">
                    <span className="codicon codicon-info text-xs" />
                    <span>
                      The folder{' '}
                      <code className="py-px px-1 bg-card-background rounded-sm font-mono">
                        {rawPath}
                      </code>{' '}
                      is empty (no files or folders inside).
                    </span>
                  </div>
                );
              }

              if (rawTreeData && Array.isArray(rawTreeData)) {
                return (
                  <TreeBlock
                    files={rawTreeData}
                    onFileClick={(fullPath) =>
                      electronWidgetBridge.postMessage({
                        command: 'openFile',
                        path: fullPath,
                      })
                    }
                  />
                );
              }

              const lines = codeContent.split('\n').filter(Boolean);
              const filePaths = lines
                .map((line) => line.trim())
                .filter((line) => line && !line.startsWith('//'));

              const treeData = buildTreeFromPaths(filePaths);

              return (
                <TreeBlock
                  files={treeData}
                  onFileClick={(fullPath) =>
                    electronWidgetBridge.postMessage({
                      command: 'openFile',
                      path: fullPath,
                    })
                  }
                />
              );
            })()}
          </Reveal>
        )}
      </ToolRow>
    </div>
  );
};
