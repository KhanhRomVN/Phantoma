import React from 'react';
import { cn } from '@renderer/utils/cn';
import { getToolLabel } from '@renderer/components/Widgets/Zen/features/chat/registries/tag.registry';
import { ToolRow } from '@renderer/modules/Code/agent/tools/shared/tool-row';
import { BaseRendererProps } from '@renderer/components/Widgets/Zen/features/chat/types/renderer.types';
import ErrorBlock from '@renderer/components/Widgets/Zen/features/chat/tools/error/ErrorBlock';

interface ListFuzzersBlockProps {
  content: string;
  maxHeight?: string;
}

interface FuzzerRow {
  id: string;
  method: string;
  host: string;
  path: string;
}

/**
 * Parse fuzzer data from output string
 * Format: "- fuzzer_0 | GET | chat.deepseek.com | /api/v0/users/current"
 */
const parseFuzzerData = (content: string): FuzzerRow[] => {
  const lines = content.split('\n').filter(Boolean);
  const dataLines = lines.filter((line) => line.trim().startsWith('-'));

  return dataLines.map((line) => {
    const cleaned = line.trim().replace(/^-\s*/, '');
    const parts = cleaned.split('|').map((p) => p.trim());

    return {
      id: parts[0] || '',
      method: parts[1] || '',
      host: parts[2] || '',
      path: parts[3] || '',
    };
  });
};

/**
 * Block displaying fuzzer requests as a professional table.
 * Columns: ID | Method | Host | Path
 */
const ListFuzzersBlock: React.FC<ListFuzzersBlockProps> = ({ content, maxHeight = '400px' }) => {
  const rows = parseFuzzerData(content);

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

  const getMethodColor = (method: string) => {
    const colors: Record<string, string> = {
      GET: 'text-emerald-400',
      POST: 'text-amber-400',
      PUT: 'text-blue-400',
      PATCH: 'text-purple-400',
      DELETE: 'text-red-400',
      OPTIONS: 'text-text-secondary',
      HEAD: 'text-text-secondary',
    };
    return colors[method?.toUpperCase()] || 'text-text-secondary';
  };

  return (
    <div className="mt-1 bg-background border rounded-[4px] overflow-hidden">
      {/* Table */}
      <div className="overflow-auto" style={{ maxHeight }}>
        <table className="w-full text-[12px]">
          <thead className="sticky top-0 bg-table-header-background border-b border-border">
            <tr>
              <th className="px-3 py-2 text-left font-semibold text-text-secondary text-[11px] w-[120px]">
                ID
              </th>
              <th className="px-3 py-2 text-left font-semibold text-text-secondary text-[11px] w-[80px]">
                Method
              </th>
              <th className="px-3 py-2 text-left font-semibold text-text-secondary text-[11px] w-[200px]">
                Host
              </th>
              <th className="px-3 py-2 text-left font-semibold text-text-secondary text-[11px]">
                Path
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
                <td className="px-3 py-2">
                  <span className={cn('font-mono font-bold', getMethodColor(row.method))}>
                    {row.method}
                  </span>
                </td>
                <td className="px-3 py-2 text-text-primary">{row.host}</td>
                <td className="px-3 py-2 text-text-primary font-mono">{row.path}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const ListFuzzersRenderer: React.FC<BaseRendererProps> = ({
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

  let fuzzerCount = 0;
  if (output && !isError) {
    const match = output.match(/Total:\s*(\d+)/);
    if (match) {
      fuzzerCount = parseInt(match[1], 10);
    }
  }

  return (
    <div className={cn('flex flex-col gap-1.5 pb-1', isLastItemInList ? 'mb-0' : 'mb-0.5')}>
      <ToolRow
        toolIcon="list"
        name={getToolLabel('list_fuzzers')}
        subText={isCompleted && !isError && fuzzerCount > 0 ? `${fuzzerCount} requests` : undefined}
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
        <ListFuzzersBlock content={output} maxHeight="400px" />
      )}
    </div>
  );
};
