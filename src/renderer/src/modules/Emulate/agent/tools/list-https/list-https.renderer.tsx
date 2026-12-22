import React from 'react';
import { cn } from '@renderer/utils/cn';

// ── Constants ──
import { getToolLabel } from '@renderer/components/Widgets/Zen/features/chat/registries/tag.registry';

// ── Components ──
import { ToolRow } from '@renderer/modules/Code/agent/tools/shared/tool-row';
import { BaseRendererProps } from '@renderer/components/Widgets/Zen/features/chat/types/renderer.types';
import ErrorBlock from '@renderer/components/Widgets/Zen/features/chat/tools/error/ErrorBlock';

interface ListHttpsBlockProps {
  /** Raw text output từ list_https (dạng list) */
  content: string;
  maxHeight?: string;
}

/**
 * Block hiển thị danh sách HTTPS requests dạng list.
 * Mỗi dòng: index | method | status | host | path | size
 */
const ListHttpsBlock: React.FC<ListHttpsBlockProps> = ({ content, maxHeight = '400px' }) => {
  const lines = content.split('\n').filter(Boolean);

  // Dòng đầu là summary: "[list_https] Total: X, Filtered: Y, Showing: Z"
  const summaryLine = lines[0] || '';
  const dataLines = lines.filter((line) => line.trim().startsWith('-'));

  // Fallback: nếu không parse được, hiển thị nguyên bản
  if (dataLines.length === 0) {
    return (
      <div className="mt-1 bg-background border rounded-[4px] overflow-hidden">
        <pre
          className="p-3 text-[12px] font-mono text-text-primary whitespace-pre-wrap overflow-auto"
          style={{ maxHeight }}
        >
          {content}
        </pre>
      </div>
    );
  }

  return (
    <div className="mt-1 bg-background border rounded-[4px] overflow-hidden">
      {/* Summary line */}
      {summaryLine && !summaryLine.startsWith('-') && (
        <div className="px-3 py-2 text-[11px] text-text-secondary border-b border-border bg-card-background">
          {summaryLine.replace(/^\[list_https\]\s*/, '')}
        </div>
      )}
      <div className="overflow-auto" style={{ maxHeight }}>
        {dataLines.map((line, idx) => (
          <div
            key={idx}
            className="px-3 py-1 text-[12px] font-mono text-text-primary border-b border-border/50 hover:bg-dropdown-item-hover transition-colors whitespace-pre-wrap"
          >
            {line.trim().replace(/^-\s*/, '')}
          </div>
        ))}
      </div>
    </div>
  );
};

export const ListHttpsRenderer: React.FC<BaseRendererProps> = ({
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

  // Parse summary từ output
  let requestCount = 0;
  let summaryText = '';
  if (output && !isError) {
    const match = output.match(/Total:\s*(\d+),\s*Filtered:\s*(\d+),\s*Showing:\s*(\d+)/);
    if (match) {
      requestCount = parseInt(match[3], 10);
      summaryText = `${match[1]} total, ${match[3]} shown`;
    }
  }

  return (
    <div className={cn('flex flex-col gap-1.5 pb-1', isLastItemInList ? 'mb-0' : 'mb-0.5')}>
      <ToolRow
        toolIcon="list"
        name={getToolLabel('list_https')}
        subText={isCompleted && !isError && requestCount > 0 ? summaryText : undefined}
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

      {output && !isError && !isCollapsed && <ListHttpsBlock content={output} maxHeight="400px" />}
    </div>
  );
};
