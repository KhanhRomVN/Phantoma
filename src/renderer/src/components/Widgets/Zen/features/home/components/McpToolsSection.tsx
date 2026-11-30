/**
 * ------------------------------------------------------------------
 * McpToolsSection
 * ------------------------------------------------------------------
 * Section kiểm tra: hiển thị projectId (scope) hiện tại và danh sách tool
 * mà AIWeb2API đang giữ (GET /v1/chatgpt-mcp/tools) để xem lấy được hay không.
 *
 * Main features:
 * - Chỉ đọc danh sách tool AIWeb2API đang giữ (việc đăng ký chỉ xảy ra khi chọn account chatgpt-mcp)
 * - Hiển thị scope hiện tại + tool theo từng scope
 * - Poll 5s, hiện lỗi nếu AIWeb2API không trả về
 * ------------------------------------------------------------------
 */

import React, { useEffect, useState } from 'react';
import { Wrench } from 'lucide-react';
import { $ } from '@renderer/utils/color';
import { useSettings } from '@renderer/components/Widgets/Zen/context/SettingsContext';
import { getZenModules } from '../../chat/registries/module.registry';


interface ScopeTools {
  scope: string;
  tools: { name: string }[];
}

const POLL_MS = 5000;

const McpToolsSection: React.FC = () => {
  const { apiUrl } = useSettings();
  const [scopes, setScopes] = useState<ScopeTools[]>([]);
  const [currentScope, setCurrentScope] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!apiUrl) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const load = async (): Promise<void> => {
      try {
        const scope =
          getZenModules()
            .filter((m) => m.mcpTools?.length)
            .map((m) => m.getConversationScope?.())
            .find(Boolean) ?? null;
        if (!cancelled) setCurrentScope(scope);

        const res = await (await fetch(`${apiUrl}/v1/chatgpt-mcp/tools`)).json();
        console.warn('[DEBUG][McpToolsSection] tools response', res);
        if (!res?.success) throw new Error(res?.message ?? 'AIWeb2API trả về lỗi');
        if (!cancelled) {
          setScopes(
            Array.isArray(res.data) ? res.data.filter((s: ScopeTools) => s.scope === scope) : [],
          );
          setError(null);
        }
      } catch (err) {
        console.warn('[DEBUG][McpToolsSection] load failed', err);
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      }
      if (!cancelled) timer = setTimeout(load, POLL_MS);
    };

    load();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [apiUrl]);

  return (
    <div className="dashboard-card flex flex-col gap-2 px-3 py-2.5 rounded-lg bg-card-background w-full">
      <div className="flex items-center gap-2">
        <div
          className="w-8 h-8 rounded-md flex items-center justify-center shrink-0"
          style={{ backgroundColor: 'rgba(16, 185, 129, 0.12)', color: 'rgb(16, 185, 129)' }}
        >
          <Wrench size={14} />
        </div>
        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
          <span
            title={currentScope ?? ''}
            className="text-sm font-bold leading-tight truncate select-text"
            style={{ color: $('--text-primary') }}
          >
            {currentScope ?? 'Chưa có projectId'}
          </span>
          <span className="text-[10px] font-medium text-text-secondary uppercase tracking-wider leading-tight">
            Project ID · MCP Tools
          </span>
        </div>
      </div>

      {error && (
        <div className="text-xs" style={{ color: 'var(--error, #ef4444)' }}>
          Không lấy được từ AIWeb2API: {error}
        </div>
      )}

      {!error && scopes.length === 0 && (
        <div className="text-xs text-text-secondary">AIWeb2API chưa có tool nào được đăng ký.</div>
      )}

      {scopes.map((s) => (
        <div key={s.scope} className="flex flex-col gap-1">
          <span className="text-[10px] text-text-secondary select-text truncate" title={s.scope}>
            {s.scope} ({s.tools.length})
          </span>
          <div className="flex flex-wrap gap-1">
            {s.tools.map((t) => (
              <span
                key={t.name}
                className="px-1.5 py-0.5 rounded text-[10px] font-medium select-text"
                style={{ backgroundColor: 'rgba(59, 130, 246, 0.12)', color: 'rgb(59, 130, 246)' }}
              >
                {t.name}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

export default React.memo(McpToolsSection);