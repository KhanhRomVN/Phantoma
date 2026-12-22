// ─── Imports ─────────────────────────────────────────────────────────────────
// ── UI ──
import { Laptop, Monitor, Network, Server, Smartphone, Tablet, Wifi } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

// ── Utils ──
import { cn } from '@renderer/utils/cn';

// ── Local ──
import { PROVIDERS, type DeviceStatus } from '../data/devices.types';
import type { DeviceConnection, DeviceKind, NetworkDevice } from '../data/network-devices.types';
import { ProviderFavicon } from './ProviderBadge';

const DEVICE_STATUS_META: Record<DeviceStatus, { label: string; dot: string; outline: string }> = {
  online: { label: 'Online', dot: 'bg-emerald-400', outline: 'outline-emerald-400' },
  idle: { label: 'Idle', dot: 'bg-amber-400', outline: 'outline-amber-400' },
  offline: { label: 'Offline', dot: 'bg-text-secondary/40', outline: 'outline-text-secondary/40' },
};

// ─── Constants ───────────────────────────────────────────────────────────────
const KIND_ICON: Record<DeviceKind, LucideIcon> = {
  laptop: Laptop,
  desktop: Monitor,
  phone: Smartphone,
  tablet: Tablet,
  server: Server,
  router: Network,
};

const CHIP = 'inline-flex h-5 shrink-0 items-center gap-1 rounded-md pl-1 pr-1.5 text-[10px] font-semibold';

const pingTone = (ms: number): string => (ms < 50 ? 'text-emerald-400' : ms < 150 ? 'text-amber-400' : 'text-red-400');

// ─── Sub-components ──────────────────────────────────────────────────────────
function ConnectionChip({ connection }: { connection: DeviceConnection }) {
  const { kind, address } = connection;
  if (kind === 'lan') {
    return (
      <span title={address} className={cn(CHIP, 'bg-text-secondary/10 text-text-secondary')}>
        <Wifi className={'h-3 w-3'} />
        LAN
      </span>
    );
  }
  const meta = PROVIDERS[kind];
  return (
    <span title={address} className={cn(CHIP, meta.soft)}>
      <ProviderFavicon provider={kind} />
      {meta.label}
    </span>
  );
}

// ─── Components ──────────────────────────────────────────────────────────────
export function DeviceCard({ device, onContextMenu }: { device: NetworkDevice; onContextMenu?: (e: React.MouseEvent) => void }) {
  const status = DEVICE_STATUS_META[device.status];
  const Icon = KIND_ICON[device.kind];

  return (
    <div
      onContextMenu={onContextMenu}
      className={cn(
        'flex items-center gap-3 rounded-xl bg-card-background px-3 py-2.5',
        device.status === 'offline' && 'opacity-60',
      )}
    >
      <span
        title={status.label}
        className={cn(
          'relative ml-0.5 grid h-[26px] w-[26px] shrink-0 place-items-center rounded-md bg-panel-background outline outline-1 outline-dashed outline-offset-2',
          status.outline,
        )}
      >
        <Icon className={'h-3.5 w-3.5 text-text-secondary'} />
        <span
          className={cn(
            'absolute -right-1 -top-1 h-1.5 w-1.5 rounded-full ring-2 ring-[var(--card-background,transparent)]',
            status.dot,
            device.status === 'online' && 'animate-pulse',
          )}
        />
      </span>

      <div className={'flex min-w-0 flex-1 flex-col gap-1'}>
        <span className={'truncate text-xs font-semibold text-text-primary'}>{device.name}</span>
        <div className={'flex min-w-0 flex-wrap items-center gap-1'}>
          {device.vendor && <span className={cn(CHIP, 'bg-primary/10 pl-1.5 text-primary')}>{device.vendor}</span>}
          {device.connections.map((c) => (
            <ConnectionChip key={c.kind} connection={c} />
          ))}
        </div>
      </div>

      <div className={'flex shrink-0 flex-col items-end gap-1 text-[11px]'}>

        {device.ping !== undefined && device.status !== 'offline' && (
          <span className={cn('font-mono', pingTone(device.ping))}>{device.ping} ms</span>
        )}
      </div>
    </div>
  );
}

