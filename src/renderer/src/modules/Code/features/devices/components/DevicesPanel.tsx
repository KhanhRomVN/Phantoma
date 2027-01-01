// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import { ipcService } from '@renderer/services/ipc.service';
import { useEffect, useMemo, useState } from 'react';

// ── UI ──
import { Plus, RefreshCw, Trash2 } from 'lucide-react';

// ── Utils ──
import { cn } from '@renderer/utils/cn';

// ── Local ──
import { useDevicesStore } from '../stores/devices.store';
import {
  PROVIDERS,
  PROVIDER_IDS,
  type HostEndpoint,
  type VpnProvider,
} from '../data/devices.types';
import type { NetworkDevice, DeviceStatus } from '../data/network-devices.types';
import { EmptyState, IconButton } from './parts';
import { RowContextMenu } from './RowContextMenu';
import { EndpointList } from './EndpointList';
import { DeviceCard } from './DeviceCard';
import { SearchFilterBar, type FilterChip } from './SearchFilterBar';
import { EndpointModal } from './EndpointModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { SudoPasswordModal } from '@renderer/components/modal/SudoPasswordModal';
import { PairDeviceModal, type PairedMobile } from './PairDeviceModal';

// ─── Component ───────────────────────────────────────────────────────────────
export function Devices() {
  const endpoints = useDevicesStore((s) => s.endpoints);
  const addEndpoint = useDevicesStore((s) => s.addEndpoint);
  const updateEndpoint = useDevicesStore((s) => s.updateEndpoint);
  const removeEndpoint = useDevicesStore((s) => s.removeEndpoint);
  const networkDevices = useDevicesStore((s) => s.networkDevices);
  const addNetworkDevice = useDevicesStore((s) => s.addNetworkDevice);
  const removeNetworkDevice = useDevicesStore((s) => s.removeNetworkDevice);
  const scanStatus = useDevicesStore((s) => s.scanStatus);
  const refresh = useDevicesStore((s) => s.refresh);
  const needsSudo = useDevicesStore((s) => s.needsSudo);
  const sudoMessage = useDevicesStore((s) => s.sudoMessage);
  const [sudoOpen, setSudoOpen] = useState(false);
  const [view, setView] = useState<'devices' | 'vpn'>('devices');
  const [scanLanOpen, setScanLanOpen] = useState(false);

  useEffect(() => {
    if (needsSudo) setSudoOpen(true);
  }, [needsSudo]);

  useEffect(() => {
    const off = ipcService.on(
      'devices:client-seen',
      (_event: unknown, client: { ip: string; deviceId: string; name: string }) => {
        useDevicesStore.getState().markClientSeen(client.ip);
      },
    );
    const timer = setInterval(() => {
      useDevicesStore.getState().expireClients();
    }, 5000);
    return () => {
      off();
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    void refresh();
    // ASSUMED: auto-scan every 15 seconds
    const timer = setInterval(() => void refresh(), 15000);
    return () => clearInterval(timer);
  }, [refresh]);

  const handleSudoSubmit = async (password: string, remember: boolean) => {
    await refresh(password);
    if (remember && !useDevicesStore.getState().needsSudo) {
      await ipcService.invoke('app:set-sudo-password', password);
    }
    if (!useDevicesStore.getState().needsSudo) setSudoOpen(false);
  };

  const [endpointDrawer, setEndpointDrawer] = useState<{
    open: boolean;
    editing: HostEndpoint | null;
    provider?: VpnProvider;
  }>({ open: false, editing: null });
  const [confirm, setConfirm] = useState<HostEndpoint | NetworkDevice | null>(null);
  const [menu, setMenu] = useState<{
    device: NetworkDevice;
    pos: { top: number; left: number };
  } | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | VpnProvider | DeviceStatus>('all');

  const handlePaired = (d: PairedMobile) => {
    const exists = useDevicesStore
      .getState()
      .networkDevices.some((n) =>
        n.connections.some((c) => c.kind === 'lan' && c.address === d.ip),
      );
    if (exists) return;
    addNetworkDevice({
      id: `pair-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: d.name,
      // ASSUMED: devices paired via QR are always phones
      vendor: d.platform === 'ios' ? 'Apple' : d.platform === 'android' ? 'Android' : 'Unknown',
      kind: 'phone',
      status: 'online',
      connections: [{ kind: 'lan', address: d.ip }],
      deviceId: d.deviceId,
    });
  };

  const deviceChips: FilterChip<'all' | DeviceStatus>[] = (
    [
      { id: 'all' as const, label: 'All', count: networkDevices.length },
      {
        id: 'online' as const,
        label: 'Online',
        count: networkDevices.filter((d) => d.status === 'online').length,
        dot: 'bg-emerald-400',
      },
      {
        id: 'idle' as const,
        label: 'Idle',
        count: networkDevices.filter((d) => d.status === 'idle').length,
        dot: 'bg-amber-400',
      },
      {
        id: 'offline' as const,
        label: 'Offline',
        count: networkDevices.filter((d) => d.status === 'offline').length,
        dot: 'bg-text-secondary/40',
      },
    ] as FilterChip<'all' | DeviceStatus>[]
  ).filter((c) => c.count > 0);

  const vpnChips: FilterChip<'all' | VpnProvider>[] = [
    { id: 'all', label: 'All', count: endpoints.length },
    ...PROVIDER_IDS.map((id) => ({
      id,
      label: PROVIDERS[id].label,
      count: endpoints.filter((e) => e.provider === id).length,
      dot: PROVIDERS[id].dot,
    })).filter((c) => c.count > 0),
  ];

  const visibleDevices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return networkDevices
      .filter((d) => filter === 'all' || d.status === filter)
      .filter((d) => {
        if (!q) return true;
        return [d.name, d.vendor, ...d.connections.map((c) => c.address)].some((v) =>
          v.toLowerCase().includes(q),
        );
      });
  }, [networkDevices, query, filter]);

  return (
    <div className={'flex min-h-0 flex-1 flex-col text-xs text-text-primary'}>
      <div className={'flex h-9 shrink-0 items-center justify-between border-b border-border px-3'}>
        <span className={'text-[11px] font-semibold uppercase tracking-wide text-text-secondary'}>
          Devices
        </span>
        <div className={'flex items-center'}>
          {view === 'devices' ? (
            <IconButton title={'Pair device'} onClick={() => setScanLanOpen(true)}>
              <Plus className={'h-3.5 w-3.5'} />
            </IconButton>
          ) : (
            <>
              <IconButton title={'Scan networks'} onClick={() => void refresh()}>
                <RefreshCw
                  className={cn('h-3.5 w-3.5', scanStatus === 'loading' && 'animate-spin')}
                />
              </IconButton>
              <IconButton
                title={'Add endpoint'}
                onClick={() => setEndpointDrawer({ open: true, editing: null })}
              >
                <Plus className={'h-3.5 w-3.5'} />
              </IconButton>
            </>
          )}
        </div>
      </div>

      <div className={'flex shrink-0 flex-col gap-2 px-3 pt-3'}>
        <div className={'grid grid-cols-2 gap-0.5 rounded-lg bg-input-background p-0.5'}>
          {(
            [
              ['devices', 'Devices'],
              ['vpn', 'VPN Providers'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => {
                setView(id);
                setFilter('all');
                setQuery('');
              }}
              className={cn(
                'h-6 rounded-md text-[11px] font-semibold uppercase tracking-wide transition-colors',
                view === id
                  ? 'bg-primary/10 text-primary'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <SearchFilterBar
          query={query}
          onQuery={setQuery}
          placeholder={view === 'devices' ? 'Search devices...' : 'Search networks...'}
          chips={view === 'devices' ? deviceChips : vpnChips}
          active={filter}
          onActive={setFilter as (v: 'all' | VpnProvider | DeviceStatus) => void}
        />
      </div>

      <div className={'flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3'}>
        {view === 'devices' ? (
          visibleDevices.length === 0 ? (
            <EmptyState
              kind={'devices'}
              title={networkDevices.length === 0 ? 'No devices yet' : 'No devices found'}
              hint={
                networkDevices.length === 0
                  ? 'Press + to pair a phone over the local network'
                  : 'Try a different search or filter'
              }
            />
          ) : (
            visibleDevices.map((d) => (
              <DeviceCard
                key={d.id}
                device={d}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setMenu({ device: d, pos: { top: e.clientY, left: e.clientX } });
                }}
              />
            ))
          )
        ) : (
          <EndpointList
            query={query}
            filter={filter as 'all' | VpnProvider}
            onAdd={(provider) => setEndpointDrawer({ open: true, editing: null, provider })}
            onEdit={(item) => setEndpointDrawer({ open: true, editing: item })}
            onDelete={(item) => setConfirm(item)}
          />
        )}
      </div>

      <EndpointModal
        isOpen={endpointDrawer.open}
        initial={endpointDrawer.editing}
        defaultProvider={endpointDrawer.provider}
        onClose={() => setEndpointDrawer((s) => ({ ...s, open: false }))}
        onSave={(draft) =>
          endpointDrawer.editing
            ? updateEndpoint(endpointDrawer.editing.id, draft)
            : addEndpoint(draft)
        }
      />
      <ConfirmDeleteModal
        isOpen={confirm !== null}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) {
            if ('provider' in confirm) removeEndpoint(confirm.id);
            else {
              if (confirm.deviceId) void ipcService.invoke('devices:unpair', confirm.deviceId);
              removeNetworkDevice(confirm.id);
            }
          }
        }}
        title={confirm && 'provider' in confirm ? 'Remove Endpoint?' : 'Remove Device?'}
        name={confirm ? ('label' in confirm ? confirm.label : confirm.name) : ''}
      />
      {menu && (
        <RowContextMenu
          position={menu.pos}
          entries={[
            {
              label: 'Remove device',
              icon: <Trash2 className={'h-3.5 w-3.5'} />,
              onClick: () => setConfirm(menu.device),
              variant: 'error',
            },
          ]}
          onClose={() => setMenu(null)}
        />
      )}
      <PairDeviceModal
        isOpen={scanLanOpen}
        onClose={() => setScanLanOpen(false)}
        onPaired={handlePaired}
      />

      <SudoPasswordModal
        isOpen={sudoOpen}
        onClose={() => setSudoOpen(false)}
        onSubmit={handleSudoSubmit}
        reason={
          'ZeroTier keeps its access token in a root-only file. Enter your password once to see every network this laptop is connected to.'
        }
        error={sudoMessage === 'Incorrect sudo password' ? sudoMessage : undefined}
      />
    </div>
  );
}
