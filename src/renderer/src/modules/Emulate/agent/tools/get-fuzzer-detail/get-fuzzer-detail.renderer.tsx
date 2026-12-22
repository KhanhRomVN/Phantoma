import React from 'react';
import { cn } from '@renderer/utils/cn';
import { getToolLabel } from '@renderer/components/Widgets/Zen/features/chat/registries/tag.registry';
import { ToolRow } from '@renderer/modules/Code/agent/tools/shared/tool-row';
import { BaseRendererProps } from '@renderer/components/Widgets/Zen/features/chat/types/renderer.types';
import ErrorBlock from '@renderer/components/Widgets/Zen/features/chat/tools/error/ErrorBlock';


interface FuzzerDetail {
  params: Record<string, any>;
  headers: Record<string, string>;
  body: string;
  url?: string;
  method?: string;
}

interface GetFuzzerDetailBlockProps {
  content: string;
  maxHeight?: string;
}

/**
 * Parse fuzzer detail from output string
 * Format: "[get_fuzzer_detail] fuzzer_N { ... }"
 */
const parseFuzzerDetail = (
  content: string,
): { id: string; detail: FuzzerDetail; url?: string; method?: string } | null => {
  try {
    // Extract fuzzer ID and JSON
    const match = content.match(/\[get_fuzzer_detail\]\s*(fuzzer_\d+)\s*(\{[\s\S]*\})/);
    if (!match) return null;

    const id = match[1];
    const jsonStr = match[2];
    const detail = JSON.parse(jsonStr) as FuzzerDetail;

    // Try to extract URL from headers or construct from host
    let url = detail.url;
    if (!url && detail.headers) {
      const host = detail.headers['Host'] || detail.headers['host'];
      if (host) {
        url = `https://${host}`;
      }
    }

    return { id, detail, url, method: detail.method };
  } catch (err) {
    console.error('[parseFuzzerDetail] Failed to parse:', err);
    return null;
  }
};

/**
 * Block displaying fuzzer request details with structured UI.
 */
const GetFuzzerDetailBlock: React.FC<GetFuzzerDetailBlockProps> = ({
  content,
  maxHeight = '400px',
}) => {
  const parsed = parseFuzzerDetail(content);

  if (!parsed) {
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

  const { detail } = parsed;
  const paramCount = Object.keys(detail.params || {}).length;
  const headerCount = Object.keys(detail.headers || {}).length;
  const hasBody = detail.body && detail.body.trim().length > 0;

  return (
    <div className="mt-1 bg-background border rounded-[4px] overflow-hidden">
      <div className="overflow-auto" style={{ maxHeight }}>
        {/* Params Section */}
        <div className="border-b border-border/50">
          <div className="px-3 py-2 bg-card-background text-[11px] font-semibold text-text-secondary">
            Params {paramCount > 0 && <span className="opacity-60">({paramCount})</span>}
          </div>
          {paramCount === 0 ? (
            <div className="px-3 py-2 text-[12px] text-text-secondary italic opacity-60">
              No parameters
            </div>
          ) : (
            <div className="divide-y divide-border/30">
              {Object.entries(detail.params).map(([key, value]) => (
                <div key={key} className="px-3 py-2 hover:bg-dropdown-item-hover transition-colors">
                  <div className="flex gap-2">
                    <span className="text-[12px] font-mono font-semibold text-primary min-w-[100px]">
                      {key}
                    </span>
                    <span className="text-[12px] font-mono text-text-primary break-all">
                      {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Headers Section */}
        <div className="border-b border-border/50">
          <div className="px-3 py-2 bg-card-background text-[11px] font-semibold text-text-secondary">
            Headers {headerCount > 0 && <span className="opacity-60">({headerCount})</span>}
          </div>
          {headerCount === 0 ? (
            <div className="px-3 py-2 text-[12px] text-text-secondary italic opacity-60">
              No headers
            </div>
          ) : (
            <div className="divide-y divide-border/30">
              {Object.entries(detail.headers).map(([key, value]) => (
                <div key={key} className="px-3 py-2 hover:bg-dropdown-item-hover transition-colors">
                  <div className="flex gap-2">
                    <span className="text-[12px] font-mono font-semibold text-primary min-w-[150px]">
                      {key}
                    </span>
                    <span className="text-[12px] font-mono text-text-primary break-all">
                      {value}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Body Section */}
        <div>
          <div className="px-3 py-2 bg-card-background text-[11px] font-semibold text-text-secondary">
            Body
          </div>
          {!hasBody ? (
            <div className="px-3 py-2 text-[12px] text-text-secondary italic opacity-60">
              Empty body
            </div>
          ) : (
            <div className="px-3 py-2">
              <pre className="text-[12px] font-mono text-text-primary whitespace-pre-wrap break-all">
                {detail.body}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const GetFuzzerDetailRenderer: React.FC<BaseRendererProps> = ({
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

  // Parse output to extract URL info for header
  const parsed = output && !isError ? parseFuzzerDetail(output) : null;
  let host = '';
  let path = '/';

  if (parsed?.url) {
    try {
      const urlObj = new URL(parsed.url);
      host = urlObj.host;
      path = urlObj.pathname + urlObj.search;
    } catch (err) {
      // Fallback to headers
      if (parsed.detail.headers) {
        host = parsed.detail.headers['Host'] || parsed.detail.headers['host'] || '';
        const referer = parsed.detail.headers['Referer'] || parsed.detail.headers['referer'];
        if (referer) {
          try {
            const refererUrl = new URL(referer);
            path = refererUrl.pathname + refererUrl.search;
          } catch {}
        }
      }
    }
  }

  return (
    <div className={cn('flex flex-col gap-1.5 pb-1', isLastItemInList ? 'mb-0' : 'mb-0.5')}>
      <ToolRow
        toolIcon="read"
        name={getToolLabel('get_fuzzer_detail')}
        value={parsed?.id}
        subText={isCompleted && !isError && host ? `${host}${path}` : undefined}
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
        <GetFuzzerDetailBlock content={output} maxHeight="400px" />
      )}
    </div>
  );
};
