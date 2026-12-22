import React from 'react';
import { cn } from '@renderer/utils/cn';
import { getToolLabel } from '@renderer/components/Widgets/Zen/features/chat/registries/tag.registry';
import { ToolRow } from '@renderer/modules/Code/agent/tools/shared/tool-row';
import { BaseRendererProps } from '@renderer/components/Widgets/Zen/features/chat/types/renderer.types';
import ErrorBlock from '@renderer/components/Widgets/Zen/features/chat/tools/error/ErrorBlock';

interface ListReportsBlockProps {
  content: string;
  maxHeight?: string;
}

interface ReportRow {
  id: string;
  title: string;
  updatedAt: string;
}

/**
 * Parse report data from output string
 * Format: "- report_1 | Security Review | 09/09 14:30"
 */
const parseReportData = (content: string): ReportRow[] => {
  const lines = content.split('\n').filter(Boolean);
  const dataLines = lines.filter((line) => line.trim().startsWith('-'));

  return dataLines.map((line) => {
    const cleaned = line.trim().replace(/^-\s*/, '');
    const parts = cleaned.split('|').map((p) => p.trim());

    return {
      id: parts[0] || '',
      title: parts[1] || '',
      updatedAt: parts[2] || '',
    };
  });
};

/**
 * Block displaying report list as a professional table.
 * Columns: ID | Title | Updated At
 */
const ListReportsBlock: React.FC<ListReportsBlockProps> = ({ content, maxHeight = '400px' }) => {
  const rows = parseReportData(content);

  if (rows.length === 0) {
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
      <div className="overflow-auto" style={{ maxHeight }}>
        <table className="w-full text-[12px]">
          <thead className="sticky top-0 bg-table-header-background border-b border-border">
            <tr>
              <th className="px-3 py-2 text-left font-semibold text-text-secondary text-[11px] w-[120px]">
                ID
              </th>
              <th className="px-3 py-2 text-left font-semibold text-text-secondary text-[11px]">
                Title
              </th>
              <th className="px-3 py-2 text-left font-semibold text-text-secondary text-[11px] w-[140px]">
                Updated At
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr
                key={idx}
                className="border-b border-border/50 hover:bg-table-row-hover transition-colors"
              >
                <td className="px-3 py-2 font-mono text-text-secondary">{row.id}</td>
                <td className="px-3 py-2 text-text-primary">{row.title}</td>
                <td className="px-3 py-2 text-text-primary font-mono">{row.updatedAt}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const ListReportsRenderer: React.FC<BaseRendererProps> = ({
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

  let reportCount = 0;
  if (output && !isError) {
    const match = output.match(/Total:\s*(\d+)/);
    if (match) {
      reportCount = parseInt(match[1], 10);
    }
  }

  return (
    <div className={cn('flex flex-col gap-1.5 pb-1', isLastItemInList ? 'mb-0' : 'mb-0.5')}>
      <ToolRow
        toolIcon="list"
        name={getToolLabel('list_reports')}
        subText={isCompleted && !isError && reportCount > 0 ? `${reportCount} reports` : undefined}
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

      {output && !isError && !isCollapsed && (
        <ListReportsBlock content={output} maxHeight="400px" />
      )}
    </div>
  );
};
