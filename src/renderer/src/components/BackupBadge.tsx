import { AlertCircle, Check, CloudUpload, Loader2 } from 'lucide-react';
import { Tooltip } from '@renderer/components/ui/Tooltip/Tooltip';
import type { BackupStatus, SyncState } from '@renderer/modules/Setting/components/Backup/useBackup';
import { cn } from '@renderer/utils/cn';

const ago = (iso?: string | null) => {
  if (!iso) return 'never';
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  if (min < 1440) return `${Math.floor(min / 60)}h ago`;
  return `${Math.floor(min / 1440)}d ago`;
};

interface BackupBadgeProps {
  status: BackupStatus;
  syncState: SyncState;
  onClick: () => void;
}

export function BackupBadge({ status, syncState, onClick }: BackupBadgeProps) {
  const changes = status.changes ?? 0;
  const unpushed = status.unpushed ?? 0;
  const pending = changes > 0 || unpushed > 0;
  const disabled = syncState === 'loading' || !pending;
  const view = {
    loading: { Icon: Loader2, text: 'Syncing', color: 'text-primary' },
    success: { Icon: Check, text: 'Synced', color: 'text-success' },
    error: { Icon: AlertCircle, text: 'Failed', color: 'text-error' },
    idle: pending
      ? { Icon: CloudUpload, text: `${changes} ± · ${unpushed} ↑`, color: 'text-warn' }
      : { Icon: Check, text: ago(status.lastSync), color: 'text-text-secondary' },
  }[syncState];

  const schedule = status.schedule?.enabled ? `every ${status.schedule.intervalMin}m` : 'manual';
  const steps = [
    { label: 'Local', value: `${changes} change(s)`, active: changes > 0 },
    { label: 'Commit', value: `${unpushed} unpushed`, active: unpushed > 0 },
    { label: 'Remote', value: ago(status.lastSync), active: !pending },
  ];

  const content = (
    <div className="w-72 p-1 text-left">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold">Backup</span>
        <span className={cn('text-[11px] font-semibold', view.color)}>
          {syncState === 'idle' ? (pending ? 'Pending' : 'Up to date') : view.text}
        </span>
      </div>

      <div className="relative mt-3 flex justify-between">
        <span className="absolute inset-x-8 top-1 border-t border-dashed border-border" />
        {steps.map((s) => (
          <div key={s.label} className="relative flex w-20 flex-col items-center gap-1">
            <span
              className={cn(
                'h-2.5 w-2.5 rounded-full',
                s.active ? 'animate-pulse bg-primary' : 'bg-text-secondary/40',
              )}
            />
            <span className="text-[11px] font-semibold">{s.label}</span>
            <span className="font-mono text-[10px] text-text-secondary">{s.value}</span>
          </div>
        ))}
      </div>

      <div className="mt-3 space-y-0.5 border-t border-border pt-2 font-mono text-[10px] text-text-secondary">
        <div className="truncate">branch: {status.branch ?? '—'}</div>
        <div className="truncate">remote: {status.remoteUrl?.replace(/\/\/[^@/]*@/, '//') ?? '—'}</div>
        <div>schedule: {schedule}</div>
      </div>
      {pending && <div className="mt-2 text-[11px] text-primary">Click to back up</div>}
    </div>
  );

  return (
    <Tooltip
      side="bottom"
      content={content}
      contentClassName="max-w-none !bg-dropdown-background border border-border !rounded-lg"
    >
      <button
        onClick={onClick}
        disabled={disabled}
        className={cn(
          'flex h-7 items-center gap-1.5 rounded-md bg-text-secondary/10 px-2 font-mono text-[11px] font-semibold',
          view.color,
          disabled ? 'cursor-default' : 'cursor-pointer hover:bg-text-secondary/20',
        )}
      >
        <view.Icon className={cn('h-3.5 w-3.5', syncState === 'loading' && 'animate-spin')} />
        {view.text}
      </button>
    </Tooltip>
  );
}
