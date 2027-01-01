import React from 'react';
// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──
import { cn } from '@renderer/utils/cn';
import { parseDiff, DiffHighlight } from '../../../shared/utils/diff.util';
import { getFileIconPath } from '@renderer/utils/file-icon';
import { getNextUserMessage } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Hooks ──

// ── Services ──
import { electronWidgetBridge } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Constants ──
import { getToolLabel } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Types ──

// ── Components ──
import { ToolRow } from '@renderer/components/ToolCallItem';

import { ErrorBlock } from '@renderer/modules/Code/shared/zen/zen-bridge';
import CodeBlock from '@renderer/components/block/CodeBlock';
import { FileContentModal } from '../../../shared/components/FileContentModal';
import { MergedRendererProps } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ─── Helper ─────────────────────────────────────────────────────────────
const getLanguageFromPath = (filePath: string): string | undefined => {
  const ext = filePath.split('.').pop()?.toLowerCase();
  if (!ext) return undefined;
  const extToLang: Record<string, string> = {
    ts: 'typescript',
    tsx: 'tsx',
    js: 'javascript',
    jsx: 'jsx',
    py: 'python',
    java: 'java',
    cpp: 'cpp',
    c: 'c',
    go: 'go',
    rs: 'rust',
    rb: 'ruby',
    php: 'php',
    swift: 'swift',
    kt: 'kotlin',
    html: 'html',
    css: 'css',
    scss: 'scss',
    json: 'json',
    yaml: 'yaml',
    yml: 'yml',
    xml: 'xml',
    md: 'markdown',
    sql: 'sql',
    sh: 'shell',
    bash: 'shell',
    ps1: 'powershell',
    dockerfile: 'dockerfile',
  };
  return extToLang[ext];
};

export const ReplaceInFileRenderer: React.FC<MergedRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
  allMessages,
  mergedItems,
  rejectedActions,
  firstUnclickedActionIndex,
}) => {
  const [isModalOpen, setIsModalOpen] = React.useState(false);

  const actionId = `${messageId}-action-${actionIndex}`;
  const rawPath = action.params.file_path || action.params.path || '';

  const handleOpenPreview = React.useCallback(() => {
    if (!rawPath) return;
    setIsModalOpen(true);
  }, [rawPath]);

  const handleClosePreview = React.useCallback(() => {
    setIsModalOpen(false);
  }, []);
  const displayName = rawPath ? rawPath.split('/').pop() || rawPath : '';

  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);

  const isPartial = false;
  const isError = !!toolOutputs?.[actionId]?.isError;

  const errorMessage = isError ? toolOutputs?.[actionId]?.output || '' : '';

  // Calculate diff stats
  let diffStats: { added: number; removed: number } | null = null;

  if (action.params.diff) {
    const stats = parseDiff(action.params.diff).stats;
    diffStats = { added: stats.added, removed: stats.removed };
  } else {
    const oldContent = action.params.old_content || action.params.old_str;
    const newContent = action.params.new_content || action.params.new_str;

    if (oldContent !== undefined && newContent !== undefined) {
      const oldLines = String(oldContent).split('\n');
      const newLines = String(newContent).split('\n');

      diffStats = {
        added: newLines.length,
        removed: oldLines.length,
      };
    }
  }

  // Handle merged items
  if (mergedItems && mergedItems.length > 1) {
    let totalAdded = 0,
      totalRemoved = 0;
    mergedItems.forEach(({ action: a }) => {
      if (a.type === 'replace_in_file' && a.params.diff) {
        const s = parseDiff(a.params.diff).stats;
        totalAdded += s.added;
        totalRemoved += s.removed;
      }
    });
    if (totalAdded > 0 || totalRemoved > 0) {
      diffStats = { added: totalAdded, removed: totalRemoved };
    }
  }

  const isCompleted = Boolean(
    !isPartial && (!!isActionClicked || isError || !!toolOutputs?.[actionId] || !!nextUserMessage),
  );

  // Check if action has validation error
  const hasValidationError = !!action.isError;

  // Check if action has been rejected (to hide error UI after rejection)
  const isRejected = rejectedActions?.has(actionId);

  // Permission decision: always 'allow' (no permission gating for replace_in_file)
  const permissionDecision = 'allow';

  // Fetch full file content (dùng cho preview đầy đủ khi cần)
  const [fullFileContent] = React.useState<string | null>(null);

  // Build diff preview data
  const approvalDiffData = React.useMemo(() => {
    const oldContent = action.params.old_content || action.params.old_str;
    const newContent = action.params.new_content || action.params.new_str;

    if (!oldContent || !newContent) return null;

    if (fullFileContent) {
      const fileLines = fullFileContent.split('\n');
      const oldLines = String(oldContent).trim().split('\n');
      const newLines = String(newContent).trim().split('\n');

      let startLineIndex = -1;

      for (let i = 0; i <= fileLines.length - oldLines.length; i++) {
        let matches = true;
        for (let j = 0; j < oldLines.length; j++) {
          if (fileLines[i + j].trim() !== oldLines[j].trim()) {
            matches = false;
            break;
          }
        }
        if (matches) {
          startLineIndex = i;
          break;
        }
      }

      if (startLineIndex !== -1) {
        const beforeLines = fileLines.slice(0, startLineIndex);
        const afterLines = fileLines.slice(startLineIndex + oldLines.length);

        const mergedLines = [...beforeLines, ...oldLines, ...newLines, ...afterLines];
        const mergedContent = mergedLines.join('\n');

        const lineHighlights: DiffHighlight[] = [];

        for (let i = 0; i < oldLines.length; i++) {
          lineHighlights.push({
            type: 'removed',
            startLine: beforeLines.length + i + 1,
            endLine: beforeLines.length + i + 1,
          });
        }

        for (let i = 0; i < newLines.length; i++) {
          lineHighlights.push({
            type: 'added',
            startLine: beforeLines.length + oldLines.length + i + 1,
            endLine: beforeLines.length + oldLines.length + i + 1,
          });
        }

        return {
          code: mergedContent,
          lineHighlights,
        };
      }
    }

    const diffText =
      action.params.diff ||
      `<<<<<<< SEARCH\n${oldContent}\n=======\n${newContent}\n>>>>>>> REPLACE`;
    const parsed = parseDiff(diffText);

    return {
      code: parsed.code,
      lineHighlights: parsed.lineHighlights,
    };
  }, [
    permissionDecision,
    fullFileContent,
    action.params.old_content,
    action.params.old_str,
    action.params.new_content,
    action.params.new_str,
    action.params.diff,
  ]);

  if (
    firstUnclickedActionIndex !== undefined &&
    actionIndex > firstUnclickedActionIndex &&
    !isActionClicked
  ) {
    return null;
  }

  return (
    <div className={cn('flex flex-col gap-2 pb-1', isLastItemInList ? 'mb-0' : 'mb-0.5')}>
      <ToolRow
        toolIcon="edit"
        fileIcon={getFileIconPath(rawPath)}
        name={getToolLabel('replace_in_file')}
        value={displayName}
        branch
        subPath={rawPath}
        onSubPathClick={() => {
          if (rawPath) electronWidgetBridge.postMessage({ command: 'openFile', path: rawPath });
        }}
        subText={
          diffStats && (diffStats.added > 0 || diffStats.removed > 0) ? (
            <>
              <span className="text-success">+{diffStats.added}</span>{' '}
              <span className="text-error">-{diffStats.removed}</span>
            </>
          ) : undefined
        }
        tone={isError ? 'error' : isCompleted ? 'success' : 'pending'}
        tooltip={rawPath}
        onClick={handleOpenPreview}
        onValueClick={handleOpenPreview}
      >

      {/* Show diff in CodeBlock when approval mode — only when not completed */}
      {!isCompleted && approvalDiffData && (
        <CodeBlock
          code={approvalDiffData.code}
          language={getLanguageFromPath(rawPath)}
          highlightRanges={
            approvalDiffData.lineHighlights.length > 0
              ? approvalDiffData.lineHighlights.map((h) => ({
                  startLine: h.startLine,
                  endLine: h.endLine,
                  color: h.type === 'added' ? 'rgb(48, 209, 88)' : 'rgb(255, 45, 85)',
                  label: h.type === 'added' ? 'Added' : 'Removed',
                }))
              : undefined
          }
        />
      )}

      {/* Show error message when there's an error */}
      {!isPartial && (hasValidationError || isError) && !isRejected && (
        <ErrorBlock
          content={
            hasValidationError && action.errorMessage
              ? `Validation Error: ${action.errorMessage}`
              : isError && errorMessage
                ? errorMessage
                : 'Unknown error occurred'
          }
          compact={true}
          maxHeight="300px"
        />
      )}

      </ToolRow>

      <FileContentModal
        isOpen={isModalOpen}
        onClose={handleClosePreview}
        filePath={rawPath}
        mode="diff"
        oldContent={action.params.old_content || action.params.old_str || ''}
        newContent={action.params.new_content || action.params.new_str || ''}
        oldContentLabel="Nội dung cũ (old_content)"
        newContentLabel="Nội dung mới (new_content)"
      />
    </div>
  );
};
