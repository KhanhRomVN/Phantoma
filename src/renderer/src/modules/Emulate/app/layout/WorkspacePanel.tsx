/**
 * ------------------------------------------------------------------
 * WorkspacePanel
 * ------------------------------------------------------------------
 * Panel chính hiển thị nội dung theo tool đang chọn (Home/Intruder/
 * Fuzzer/Resource/Source/Log). Chứa TabBar điều hướng.
 *
 * Các chức năng chính:
 * - TabBar điều hướng giữa các tools
 * - Hiển thị RequestTable + RequestDetails cho Home
 * - Điều hướng đến các panel tương ứng theo selectedTool
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useMemo, memo, createElement, FC, useState, useEffect, useRef } from 'react';

// ── UI ──
import {
  RequestTable,
  RequestDetails,
  WebSocketUI,
} from '../../features/network/components/Home/Home';
import type { RequestTableApi } from '../../features/network/components/Home/RequestTable';
import { ResourcesPanel } from '../../features/resources/components/Resources';
import { PayloadPanel } from '../../features/fuzzer/components/Fuzzer';
import { SourcesPanel } from '../../features/source/components/Source';
import { ReportPanel } from '../../features/reports/components/Report';
import { LogViewer } from '../../features/network/components/Log/Log';
import CodeWorkspacePanel from '../../features/code/components/Code';

// ── Constants ──
import { ToolType, TOOLS } from '../../shared/constants/tools';
import { detectResourceType } from '../../shared/constants/resource';

// ── Stores ──
import { useNetworkStore } from '../../features/network/stores/network.store';

// ── Services ──
import { emulateApi } from '@renderer/modules/Emulate/emulate.api';

// ── Hooks ──
import { CdpScriptUnpackedData } from '../../features/network/types/network.types';

// ── Types ──
import { NetworkRequest } from '../../features/network/types/inspector.types';

// ── Utils ──
import { cn } from '@renderer/utils/cn';

// ── Icons ──
import { TabEmptyState } from './TabEmptyState';

const NO_TARGET_STATES: Record<
  ToolType,
  { chips: [string, string, string]; title: string; description: string }
> = {
  home: {
    chips: ['GET', 'POST', '200'],
    title: 'No traffic to inspect',
    description: 'Select a target and start a session to capture its requests.',
  },
  fuzzer: {
    chips: ['FUZZ', '{id}', '403'],
    title: 'Nothing to fuzz yet',
    description: 'Select a target to replay and fuzz its requests.',
  },
  resource: {
    chips: ['IMG', 'WASM', 'JSON'],
    title: 'No resources yet',
    description: 'Select a target to browse the assets it loads.',
  },
  source: {
    chips: ['JS', 'CSS', 'HTML'],
    title: 'No source files yet',
    description: 'Select a target to explore its captured source code.',
  },
  report: {
    chips: ['MD', 'POC', 'CVE'],
    title: 'No reports yet',
    description: 'Select a target to view or write its reports.',
  },
  log: {
    chips: ['INFO', 'WARN', 'ERROR'],
    title: 'No logs yet',
    description: 'Session logs will appear here.',
  },
  code: {
    chips: ['TS', 'JS', '{ }'],
    title: 'No code folder yet',
    description: 'Select a target, then open a folder to explore its code.',
  },
};

// ── Toolbar ──
import { RequestToolbar } from '../../features/network/components/Home/RequestToolbar';
import { DEFAULT_COLUMN_VISIBILITY } from '../../features/network/components/Home/request-columns';
import type { ColumnVisibility } from '../../features/network/components/Home/request-columns';

// ─── Interfaces ─────────────────────────────────────────────────────────
import type { TargetTab, TargetState } from '../../features/targets/types/target.types';

interface WorkspacePanelProps {
  selectedTool: ToolType;
  activeTargetId: string | null;
  targetStates: Record<string, TargetState>;
  targetTabs?: TargetTab[];
  setState?: React.Dispatch<React.SetStateAction<any>>;
  selectedId: string | null;
  searchTerm: string;
  filter: any;
  isFilterOpen: boolean;
  fuzzerTargetId: string | null;
  unpackedScripts: Map<string, CdpScriptUnpackedData>;
  currentTargetUrl: string | undefined;
  getColorByIndex: (index: number) => string;
  onSetSelectedTool: (tool: ToolType) => void;
  onSetSelectedId: (id: string | null) => void;
  onSearchChange: (term: string) => void;
  onFilterChange: (value: any) => void;
  onToggleFilter: () => void;
  onSendToFuzzer: (req: NetworkRequest) => void;
  onClearRequests: () => void;
  onLaunchTarget: (
    appId: string,
    proxyUrl: string,
    customUrl?: string,
    mode?: 'browser' | 'electron' | 'native' | 'cdp',
  ) => Promise<void>;
  onToggleIntercept: () => void;
  onStopTarget: () => void;
  onStartTarget: (targetId: string, mode: 'mitm' | 'cdp' | 'frida') => void;
  isTargetActive: (targetId: string) => boolean;
  /** Callback load thêm items từ Worker khi scroll */
  loadMore?: (offset: number, limit?: number) => void;
  /** Tổng số requests trong Worker */
  workerTotalCount?: number;
}

const WorkspacePanel: FC<WorkspacePanelProps> = ({
  selectedTool,
  activeTargetId,
  targetStates,
  targetTabs = [],
  setState,
  selectedId,
  searchTerm,
  filter,
  isFilterOpen,
  fuzzerTargetId,
  unpackedScripts,
  currentTargetUrl,
  getColorByIndex,
  onSetSelectedTool,
  onSetSelectedId,
  onSearchChange,
  onFilterChange,
  onToggleFilter,
  onSendToFuzzer,
  onClearRequests,
  onLaunchTarget,
  onToggleIntercept,
  onStopTarget,
  onStartTarget,
  isTargetActive,
  loadMore,
  workerTotalCount,
}) => {
  const emptySet = useMemo(() => new Set<string>(), []);
  const tableApiRef = useRef<RequestTableApi | null>(null);
  const assetsVersion = useNetworkStore((s) => s.assetsVersion);
  const requests = useMemo(
    () => Array.from(useNetworkStore.getState().assetMap.values()),
    [assetsVersion],
  );
  const [dbCounts, setDbCounts] = useState({ fuzzer: 0, report: 0 });
  const [viewMode, setViewMode] = useState<'https' | 'websocket'>('https');
  const [columnVisibility, setColumnVisibility] =
    useState<ColumnVisibility>(DEFAULT_COLUMN_VISIBILITY);

  useEffect(() => {
    if (!activeTargetId || activeTargetId === 'default') {
      setDbCounts({ fuzzer: 0, report: 0 });
      return;
    }
    let cancelled = false;
    const loadCounts = async () => {
      const [reqRes, repRes] = await Promise.all([
        emulateApi.listRequests(activeTargetId),
        emulateApi.listReports(activeTargetId),
      ]);
      if (!cancelled) {
        setDbCounts({
          fuzzer: reqRes.success && reqRes.data ? reqRes.data.length : 0,
          report: repRes.success && repRes.data ? repRes.data.length : 0,
        });
      }
    };
    loadCounts();
    window.addEventListener('fuzzer-updated', loadCounts);
    return () => {
      cancelled = true;
      window.removeEventListener('fuzzer-updated', loadCounts);
    };
  }, [activeTargetId]);

  const sourceCount = useMemo(() => {
    const urls = new Set<string>();
    let count = unpackedScripts.size;
    for (const [, script] of unpackedScripts) {
      urls.add(script.url);
    }
    requests.forEach((req) => {
      const isSource =
        req.type?.toUpperCase() === 'JS' ||
        req.type?.toUpperCase() === 'CSS' ||
        req.type?.toUpperCase() === 'HTML';
      if (isSource && req.responseBody && !urls.has(req.url)) {
        urls.add(req.url);
        count++;
      }
    });
    return count;
  }, [requests, unpackedScripts]);

  const resourceCount = useMemo(() => {
    const seen = new Set<string>();
    let count = 0;
    requests.forEach((req) => {
      const type = detectResourceType(
        req.responseHeaders?.['content-type'] || req.responseHeaders?.['Content-Type'] || '',
        req.path,
      );
      if (type !== 'other' && !seen.has(req.url)) {
        seen.add(req.url);
        count++;
      }
    });
    return count;
  }, [requests]);

  const TabBar = (
    <div className="flex h-10 border-b border-border shrink-0 overflow-x-auto gap-0.5 px-2">
      {(Object.keys(TOOLS) as ToolType[]).map((id) => {
        const tool = TOOLS[id];
        const tabColor = getColorByIndex(tool.accentIndex);
        const isActive = selectedTool === id;
        return (
          <button
            key={id}
            onClick={() => onSetSelectedTool(id)}
            className={cn(
              'flex items-center gap-1.5 px-3 h-full text-sm font-medium whitespace-nowrap cursor-pointer transition-all border-b-2',
              isActive
                ? 'text-text-primary'
                : 'text-text-secondary border-transparent hover:text-text-primary hover:bg-dropdown-item-hover',
            )}
            style={{
              borderBottomColor: isActive ? tabColor : 'transparent',
            }}
          >
            <span style={{ color: isActive ? tabColor : undefined }}>
              {createElement(tool.icon, { size: 14, strokeWidth: 1.5 })}
            </span>
            <span>{tool.label}</span>
            {(id === 'fuzzer' || id === 'source' || id === 'resource' || id === 'report') && (
              <span className="ml-1 text-xs text-text-secondary">
                {id === 'fuzzer'
                  ? dbCounts.fuzzer
                  : id === 'source'
                    ? sourceCount
                    : id === 'resource'
                      ? resourceCount
                      : dbCounts.report}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="flex-1 flex flex-col min-w-0">
      {TabBar}

      {!activeTargetId || activeTargetId === 'default' ? (
        <div className="flex-1 min-h-0">
          {selectedTool === 'log' ? (
            <LogViewer />
          ) : (
            <TabEmptyState
              icon={TOOLS[selectedTool].icon}
              {...NO_TARGET_STATES[selectedTool]}
            />
          )}
        </div>
      ) : (
        <>
          {selectedTool === 'home' && (
            <>
              <div className="flex-1 min-h-0 border-b border-border flex flex-col">
                <RequestToolbar
                  viewMode={viewMode}
                  onViewModeChange={setViewMode}
                  searchTerm={searchTerm}
                  onSearchChange={onSearchChange}
                  count={workerTotalCount}
                  isFilterOpen={isFilterOpen}
                  onToggleFilter={onToggleFilter}
                  columnVisibility={columnVisibility}
                  onColumnVisibilityChange={setColumnVisibility}
                  onClear={onClearRequests}
                  isTargetActive={isTargetActive(activeTargetId)}
                  activeTargetMode={
                    (targetStates[activeTargetId]?.mode as 'mitm' | 'cdp' | 'frida' | undefined) ||
                    null
                  }
                  onStopTarget={onStopTarget}
                  isInterceptActive={targetStates[activeTargetId]?.isIntercepting || false}
                  onToggleIntercept={onToggleIntercept}
                  onScrollToTop={() => tableApiRef.current?.scrollToTop()}
                  onScrollToSelected={() => tableApiRef.current?.scrollToSelected()}
                  canScrollToSelected={!!selectedId}
                />

                {/* Independent content div: RequestTable OR WebSocketUI */}
                <div className="flex-1 min-h-0 overflow-hidden">
                  {viewMode === 'https' ? (
                    <RequestTable
                      hideSearchBar
                      tableApiRef={tableApiRef}
                      columnVisibility={columnVisibility}
                      filter={filter}
                      selectedId={selectedId}
                      onSelect={onSetSelectedId}
                      searchTerm={searchTerm}
                      onSearchChange={onSearchChange}
                      interceptedIds={emptySet}
                      pendingActionIds={emptySet}
                      onForward={() => {}}
                      onDrop={() => {}}
                      onDelete={() => {}}
                      appId="emulate-app"
                      onSendToFuzzer={onSendToFuzzer}
                      onLaunchTarget={onLaunchTarget}
                      onClearRequests={onClearRequests}
                      currentTargetAppId={activeTargetId || undefined}
                      currentTargetUrl={currentTargetUrl}
                      isTargetActive={isTargetActive(activeTargetId)}
                      activeTargetMode={
                        (targetStates[activeTargetId]?.mode as
                          'mitm' | 'cdp' | 'frida' | undefined) || null
                      }
                      isInterceptActive={targetStates[activeTargetId]?.isIntercepting || false}
                      onToggleIntercept={onToggleIntercept}
                      onStopTarget={onStopTarget}
                      onStartTarget={onStartTarget}
                      loadMore={loadMore}
                      totalCount={workerTotalCount}
                    />
                  ) : (
                    <WebSocketUI searchTerm={searchTerm} />
                  )}
                </div>
              </div>
              <div className="flex-1 min-h-0">
                <RequestDetails
                  selectedId={selectedId}
                  searchTerm={searchTerm}
                  filter={filter}
                  onFilterChange={onFilterChange}
                  onSearchTermChange={onSearchChange}
                  onSelectRequest={onSetSelectedId}
                  onSetCompare1={() => {}}
                  onSetCompare2={() => {}}
                  appId="emulate-app"
                  onToggleFilter={onToggleFilter}
                  isFilterOpen={isFilterOpen}
                  targetId={activeTargetId}
                  isSessionRunning={targetStates[activeTargetId]?.isActive || false}
                />
              </div>
            </>
          )}
          {selectedTool === 'fuzzer' && (
            <div className="flex-1 overflow-hidden">
              <PayloadPanel
                selectedRequestId={fuzzerTargetId}
                targetId={activeTargetId}
                isTargetRunning={targetStates[activeTargetId]?.isActive || false}
              />
            </div>
          )}
          {selectedTool === 'resource' && (
            <div className="flex-1 overflow-hidden">
              <ResourcesPanel />
            </div>
          )}
          {selectedTool === 'source' && (
            <div className="flex-1 overflow-hidden">
              <SourcesPanel unpackedScripts={unpackedScripts} />
            </div>
          )}
          {selectedTool === 'report' && (
            <div className="flex-1 overflow-hidden">
              <ReportPanel targetId={activeTargetId} />
            </div>
          )}
          {selectedTool === 'log' && (
            <div className="flex-1 overflow-hidden">
              <LogViewer />
            </div>
          )}
          {selectedTool === 'code' &&
            (() => {
              const workspacePath =
                activeTargetId && targetStates[activeTargetId]
                  ? targetStates[activeTargetId].workspacePath
                  : undefined;
              return (
                <div className="flex-1 overflow-hidden">
                  <CodeWorkspacePanel
                    activeTargetId={activeTargetId}
                    targetWorkspacePath={workspacePath}
                    onUpdateWorkspacePath={
                      setState
                        ? async (targetId, path) => {
                            // Update via emulateApi
                            try {
                              const targetTab = targetTabs.find((t) => t.id === targetId);
                              if (targetTab) {
                                await emulateApi.updateTarget(targetId, { workspace_path: path });
                                // Update local state
                                const updatedTargets = targetTabs.map((t) =>
                                  t.id === targetId
                                    ? { ...t, workspacePath: path || undefined }
                                    : t,
                                );
                                setState((prev) => ({
                                  ...prev,
                                  targetTabs: updatedTargets,
                                  targetStates: {
                                    ...prev.targetStates,
                                    [targetId]: {
                                      ...prev.targetStates[targetId],
                                      workspacePath: path || undefined,
                                    },
                                  },
                                }));
                              }
                            } catch (error) {
                              console.error('Failed to update workspace path:', error);
                            }
                          }
                        : undefined
                    }
                  />
                </div>
              );
            })()}
        </>
      )}
    </div>
  );
};

export default memo(WorkspacePanel);
