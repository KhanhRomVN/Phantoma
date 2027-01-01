// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import React from 'react';

// ── Utils ──

// ── Constants ──
import { getToolLabel } from '@renderer/modules/Code/shared/zen/zen-bridge';

// Services
import { electronWidgetBridge } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Types ──
import { BaseRendererProps } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Utils ──
import { getNextUserMessage } from '@renderer/modules/Code/shared/zen/zen-bridge';


// ── Components ──
import { ToolRow } from '@renderer/components/ToolCallItem';
import { Reveal } from '../shared/reveal';
import { TreeBlock } from '@renderer/components/ui/Explore';
import { ErrorBlock } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { buildTreeFromPaths } from '@renderer/utils/tree-builder.util';
import { getFileIconPath } from '@renderer/utils/file-icon';

// ─── Component ───────────────────────────────────────────────────────────────
export const FindFilesRenderer: React.FC<BaseRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
  allMessages,
}) => {
  // ── Derived ──
  const [isCollapsed, setIsCollapsed] = React.useState(true);

  const actionId = `${messageId}-action-${actionIndex}`;

  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);

  const isPartial = false;
  const isError = !!toolOutputs?.[actionId]?.isError;
  const errorMessage = isError ? toolOutputs?.[actionId]?.output || '' : '';

  const output = toolOutputs?.[actionId]?.output;
  const codeContent = typeof output === 'string' ? output : '';

  const isCompleted = Boolean(
    !isPartial && (!!isActionClicked || isError || !!toolOutputs?.[actionId] || !!nextUserMessage),
  );

  let fileCount = 0;
  if (codeContent && !isError) {
    try {
      const match = codeContent.match(/Found (\d+) file\(s\)/);
      if (match) {
        fileCount = parseInt(match[1], 10);
      }
    } catch (err) {
      console.warn('[FindFilesRenderer] Failed to parse file count:', err);
    }
  }

  return (
    <div className={isLastItemInList ? 'pb-1' : 'pb-1 mb-0.5'}>
      <ToolRow
        toolIcon="find"
        fileIcon={getFileIconPath([action.params.file_names || action.params.file_name].flat()[0] || '')}
        name={getToolLabel('find_files')}
        value={[action.params.file_names || action.params.file_name].flat().join(' | ')}
        branch
        subText={`${
          isCompleted ? `${fileCount} ${fileCount === 1 ? 'file' : 'files'}` : 'Pending approval'
        } · ${action.params.folder_path || '.'}`}
        tone={isError ? 'error' : isCompleted ? 'success' : 'pending'}
        tooltip={action.params.folder_path || '.'}
        onClick={isCompleted ? () => setIsCollapsed((v) => !v) : undefined}
        trailing={
          isCompleted ? (
            <span
              className={`codicon codicon-chevron-${isCollapsed ? 'right' : 'down'}`}
              style={{ fontSize: '10px', opacity: 0.5 }}
            />
          ) : undefined
        }
      >
        {isError && errorMessage && (
          <ErrorBlock content={errorMessage} compact={true} maxHeight="300px" />
        )}
        {codeContent && !isError && (
          <Reveal open={!isCollapsed}>
            <div className="mt-2">
              {(() => {
                const lines = codeContent.split('\n');
                const filePaths: string[] = [];

                for (const line of lines) {
                  if (line.startsWith('- ')) {
                    const filePath = line.substring(2).trim();
                    if (filePath) {
                      filePaths.push(filePath);
                    }
                  }
                }

                if (filePaths.length === 0) {
                  return (
                    <div className="py-2.5 px-3 bg-card-background border border-border rounded text-text-secondary opacity-70 italic text-[11px]">
                      No files found matching the search criteria.
                    </div>
                  );
                }

                const treeData = buildTreeFromPaths(filePaths);

                return (
                  <div className="bg-card-background border border-border rounded max-h-[400px] overflow-y-auto">
                    <TreeBlock
                      files={treeData}
                      onFileClick={(path) => {
                        electronWidgetBridge.postMessage({
                          command: 'openFile',
                          path,
                        });
                      }}
                    />
                  </div>
                );
              })()}
            </div>
          </Reveal>
        )}
      </ToolRow>
    </div>
  );
};
