/**
 * ------------------------------------------------------------------
 * HeaderBar
 * ------------------------------------------------------------------
 * Thanh tiêu đề trên cùng của ứng dụng. Chứa logo PHANTOMA,
 * thanh tìm kiếm nhanh, các chỉ số hệ thống (CPU/RAM/Disk),
 * nút điều hướng và các nút điều khiển cửa sổ.
 *
 * Main features:
 * - Mở QuickNav qua click hoặc phím tắt
 * - Hiển thị chỉ số hệ thống mock (CPU/RAM/Disk)
 * - Điều khiển cửa sổ: minimize, maximize, close
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ─
import { ipcService } from '@renderer/services/ipc.service';
import { useCallback, useEffect, useRef, useState } from 'react';

// ── Hooks ─
import { useActiveModule } from '@renderer/hooks/useActiveModule';

// ── UI ─
import {
  Minus,
  Square,
  X,
  Download,
  RefreshCw,
  Loader2,
} from 'lucide-react';

// ── Components ──
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
} from '@renderer/components/ui/Dropdown';
import { Button } from '@renderer/components/ui/Button';
import { ForkUpdateInfo } from '@renderer/modules/Profile/shared/types';
import { profileApi } from '@renderer/modules/Profile/shared/profile.api';
import SyncConfirmModal from '@renderer/modules/Setting/components/Backup/SyncConfirmModal';
import { ToastContainer } from '@renderer/components/ui/Toast';
import { COMMIT_MESSAGE, useBackup } from '@renderer/modules/Setting/components/Backup/useBackup';

import { ConnectionSummary, useServices } from './ConnectionStatus';

import { getModuleById } from '@renderer/modules/module.registry';

import { BackupBadge } from './BackupBadge';
import { CodeHeaderControls } from '@renderer/modules/Code/app/layout/CodeHeaderControls';

// ── Utils ─
import { cn } from '@renderer/utils/cn';
// ─── Browser update ─────────────────────────────────────────────────────
const POLL_BUSY_MS = 1000;
const POLL_OFFLINE_MS = 3000; // ASSUMED: profile server may start after the renderer (on-demand spawn), so retry until it answers
const POLL_IDLE_MS = 10 * 60 * 1000;

const isBusy = (f: ForkUpdateInfo): boolean => !!f.job && f.job.phase !== 'error';

function useForkUpdates() {
  const [forks, setForks] = useState<ForkUpdateInfo[] | null>(null);
  const [checking, setChecking] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);

  const load = useCallback(async (force = false) => {
    if (timer.current) clearTimeout(timer.current);
    let delay = POLL_OFFLINE_MS;
    try {
      const data = force
        ? await profileApi.browser.checkUpdates()
        : await profileApi.browser.updates();
      if (!alive.current) return;
      setForks(data);
      delay = data.some(isBusy) ? POLL_BUSY_MS : POLL_IDLE_MS;
    } catch {
      if (!alive.current) return;
    }
    timer.current = setTimeout(() => void load(), delay);
  }, []);

  useEffect(() => {
    alive.current = true;
    void load();
    return () => {
      alive.current = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [load]);

  const check = async () => {
    setChecking(true);
    await load(true);
    setChecking(false);
  };

  const install = async (id: string) => {
    try {
      const info = await profileApi.browser.installFork(id);
      setForks((prev) => prev?.map((f) => (f.id === id ? info : f)) ?? prev);
    } catch (err) {
      console.error('Failed to start browser install:', err);
    }
    void load();
  };

  return { forks, checking, check, install };
}

function summarize(forks: ForkUpdateInfo[] | null) {
  if (!forks) return { label: 'Browsers', tone: 'idle' as const };
  const busy = forks.find(isBusy);
  if (busy?.job) {
    const pct = busy.job.phase === 'downloading' ? ` ${Math.round(busy.job.progress * 100)}%` : '';
    return { label: `Installing${pct}`, tone: 'busy' as const };
  }
  const updatable = forks.filter((f) => f.hasUpdate);
  if (updatable.length > 0)
    return { label: `Update available (${updatable.length})`, tone: 'update' as const };
  const first = forks[0];
  return {
    label: first?.current ? `Chromium ${first.current}` : 'Browsers',
    tone: 'idle' as const,
  };
}

// ─── Interfaces ─────────────────────────────────────────────────────────
interface HeaderBarProps {
  onOpenQuickNav?: () => void;
}

// ─── Component ──────────────────────────────────────────────────────────
export function HeaderBar(_props: HeaderBarProps) {
  // ── Hooks ─
  const { activeModule } = useActiveModule();

  // ── State ─
  const [isMaximized, setIsMaximized] = useState(false);
  const backup = useBackup();
  const { forks, checking, check, install } = useForkUpdates();
  const { label, tone } = summarize(forks);
  const [isSyncConfirmOpen, setIsSyncConfirmOpen] = useState(false);
  const backupChanges = backup.status?.changes ?? 0;

  const serviceUrls = useServices();

  // ── Derived

  // ── Effects ──
  useEffect(() => {
    const checkMaximized = async () => {
      try {
        const maximized = await ipcService.invoke('window:isMaximized');
        setIsMaximized(maximized);
      } catch (error) {}
    };
    checkMaximized();

    const handleMaximize = () => setIsMaximized(true);
    const handleUnmaximize = () => setIsMaximized(false);

    ipcService.on('window:maximized', handleMaximize);
    ipcService.on('window:unmaximized', handleUnmaximize);

    return () => {
      ipcService.off('window:maximized', handleMaximize);
      ipcService.off('window:unmaximized', handleUnmaximize);
    };
  }, []);

  // ── Handlers ──

  const handleMinimize = () => {
    ipcService
      .invoke('window:minimize')
      .catch((err) => console.error('Failed to minimize window:', err));
  };

  const handleMaximize = () => {
    if (isMaximized) {
      ipcService
        .invoke('window:unmaximize')
        .catch((err) => console.error('Failed to unmaximize window:', err));
    } else {
      ipcService
        .invoke('window:maximize')
        .catch((err) => console.error('Failed to maximize window:', err));
    }
  };

  const handleClose = () => {
    ipcService.invoke('window:close').catch((err) => console.error('Failed to close window:', err));
  };

  // ── Render ──
  return (
    <>
      <div className="h-10 w-full shrink-0 border-b border-border bg-panel-background/80 backdrop-blur-sm px-4 flex items-center select-none">
        {/* Left Section */}
        <div className="flex items-center gap-3 flex-1">
          {(() => {
            const current = getModuleById(activeModule);
            if (!current) return null;
            const Icon = current.icon;
            return (
              <div className="flex items-center gap-2 text-sm font-extrabold text-text-primary">
                {current.logo ? (
                  <img className="block h-6 w-auto" src={current.logo} alt="" />
                ) : (
                  <Icon className={cn('w-5 h-5', current.color)} />
                )}
                {current.title}
              </div>
            );
          })()}
          {activeModule === 'code' && <CodeHeaderControls />}
          <div id="header-nav-slot" className="flex min-w-0 items-center" />
        </div>

        {/* Right Section */}
        <div className="flex items-center gap-3 flex-1 justify-end">
          <div id="header-actions-slot" className="flex items-center gap-1 empty:hidden" />
          {(tone !== 'idle' || forks?.some((f) => f.job)) && (
          <div>
            <Dropdown align="end" width={340}>
              <DropdownTrigger asChild>
                <button
                  className={cn(
                    'flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer',
                    tone === 'update' && 'bg-primary/15 text-primary hover:bg-primary/25',
                    tone === 'busy' && 'bg-amber-500/15 text-amber-500 hover:bg-amber-500/25',
                    tone === 'idle' &&
                      'bg-text-secondary/10 text-text-secondary hover:bg-text-secondary/15',
                  )}
                >
                  {tone === 'busy' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2} />
                  ) : (
                    <Download className="w-3.5 h-3.5" strokeWidth={2} />
                  )}
                  <span className="whitespace-nowrap">{label}</span>
                  {tone === 'update' && (
                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                  )}
                </button>
              </DropdownTrigger>
              <DropdownContent>
                {!forks && (
                  <DropdownItem disabled closeOnSelect={false}>
                    Profile server is not reachable
                  </DropdownItem>
                )}
                {forks?.map((f) => (
                  <DropdownItem
                    key={f.id}
                    noPadding
                    closeOnSelect={false}
                    className="py-1.5 px-3 items-start"
                  >
                    <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                      <span className="text-[13px] font-medium text-text-primary">{f.name}</span>
                      <span className="text-[11px] font-mono text-text-secondary">
                        {f.current ? `Installed ${f.current}` : 'Not installed'}
                        {f.latest ? ` · Latest ${f.latest}` : ''}
                      </span>
                      {f.job?.phase === 'error' && (
                        <span className="text-[11px] text-error truncate">{f.job.error}</span>
                      )}
                      {!f.job && f.checkError && (
                        <span className="text-[11px] text-error truncate">{f.checkError}</span>
                      )}
                      {!f.supported && (
                        <span className="text-[11px] text-text-secondary">
                          Auto-update is not supported on this platform
                        </span>
                      )}
                    </div>
                    {isBusy(f) && f.job ? (
                      <span className="text-[11px] font-mono text-amber-500 self-center whitespace-nowrap">
                        {f.job.phase === 'downloading'
                          ? `${Math.round(f.job.progress * 100)}%`
                          : f.job.phase}
                      </span>
                    ) : (
                      f.supported &&
                      (f.hasUpdate || f.job?.phase === 'error') && (
                        <Button
                          className="self-center bg-primary/10 text-primary hover:bg-primary/20 active:bg-primary/30"
                          onClick={(e) => {
                            e.stopPropagation();
                            void install(f.id);
                          }}
                        >
                          Update
                        </Button>
                      )
                    )}
                  </DropdownItem>
                ))}
                <DropdownSeparator />
                <DropdownItem
                  icon={<RefreshCw className={cn('w-3.5 h-3.5', checking && 'animate-spin')} />}
                  closeOnSelect={false}
                  onClick={() => void check()}
                  disabled={checking}
                >
                  Check for updates
                </DropdownItem>
              </DropdownContent>
            </Dropdown>
          </div>
          )}
          <ConnectionSummary urls={serviceUrls} activeId={activeModule} />
          {backup.status?.enabled && (
            <BackupBadge
              status={backup.status}
              syncState={backup.syncState}
              onClick={() => setIsSyncConfirmOpen(true)}
            />
          )}

          {/* Window Controls */}
          <div className="flex items-center gap-1 ml-1 border-l border-border/50 pl-2">
            <button
              onClick={handleMinimize}
              className="w-7 h-7 rounded-md flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-card-hover transition-colors"
              title="Minimize"
            >
              <Minus className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
            <button
              onClick={handleMaximize}
              className="w-7 h-7 rounded-md flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-card-hover transition-colors"
              title={isMaximized ? 'Restore' : 'Maximize'}
            >
              <Square className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
            <button
              onClick={handleClose}
              className="w-7 h-7 rounded-md flex items-center justify-center text-text-secondary hover:text-white hover:bg-red-500/80 transition-colors"
              title="Close"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </div>

      <SyncConfirmModal
        isOpen={isSyncConfirmOpen}
        onClose={() => setIsSyncConfirmOpen(false)}
        onConfirm={() => {
          setIsSyncConfirmOpen(false);
          void backup.sync();
        }}
        changes={backupChanges}
        commitMessage={COMMIT_MESSAGE}
      />
      <ToastContainer />
    </>
  );
}
