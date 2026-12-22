// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import { useMemo, useState } from 'react';

// ── UI ──
import { ChevronDown, Copy, Pencil, Plus, Power, QrCode, Trash2, Users } from 'lucide-react';

// ── Utils ──
import { cn } from '@renderer/utils/cn';

// ── Local ──
import { useDevicesStore } from '../stores/devices.store';
import {
  PROVIDERS,
  PROVIDER_IDS,
  endpointUrl,
  type EndpointPeer,
  type HostEndpoint,
  type VpnProvider,
} from '../data/devices.types';
import { ProviderLabel, ProviderFaviconBadge } from './ProviderBadge';
import { EmptyState, IconButton } from './parts';
import { RowContextMenu, type MenuEntry } from './RowContextMenu';
import { QrModal } from './QrModal';

// ─── Constants ───────────────────────────────────────────────────────────────
const copy = (text: string) => void navigator.clipboard.writeText(text);

// ─── Interfaces ──────────────────────────────────────────────────────────────
interface EndpointListProps {
  query: string;
  filter: 'all' | VpnProvider;
  onAdd: (provider?: VpnProvider) => void;
  onEdit: (endpoint: HostEndpoint) => void;
  onDelete: (endpoint: HostEndpoint) => void;
}

type MenuState = { id: string; pos: { top: number; left: number } } | null;

// ─── Sub-components ──────────────────────────────────────────────────────────
function PeerRow({ peer, isSelf }: { peer: EndpointPeer; isSelf?: boolean }) {
  return (
    <div className={'flex min-w-0 items-center gap-2 rounded-lg px-2 py-1.5'}>
      <span
        className={cn('h-1.5 w-1.5 shrink-0 rounded-full', peer.online ? 'bg-emerald-400' : 'bg-text-secondary/40')}
      />
      <div className={'flex min-w-0 flex-1 items-center gap-1.5'}>
        <span className={'min-w-0 truncate text-[11px] text-text-primary'}>{peer.name}</span>
        {isSelf && (
          <span className={'shrink-0 rounded bg-emerald-400/10 px-1.5 py-0.5 text-[9px] font-bold text-emerald-400'}>ME</span>
        )}
      </div>
      {peer.os && <span className={'shrink-0 text-[10px] text-text-secondary'}>{peer.os}</span>}
      {peer.detail && <span className={'shrink-0 font-mono text-[10px] text-text-secondary'}>{peer.detail}</span>}
      {peer.ip && <span className={'shrink-0 font-mono text-[10px] text-text-secondary'}>{peer.ip}</span>}
    </div>
  );
}

function EndpointCard({
  endpoint,
  hostRunning,
  expanded,
  onToggle,
  onContextMenu,
}: {
  endpoint: HostEndpoint;
  hostRunning: boolean;
  expanded: boolean;
  onToggle: () => void;
  onContextMenu: (e: React.MouseEvent) => void;
}) {
  const meta = PROVIDERS[endpoint.provider];
  const live = endpoint.enabled && hostRunning;
  const peers = useMemo(
    () => [...(endpoint.peers ?? [])].sort((a, b) => Number(b.online) - Number(a.online)),
    [endpoint.peers],
  );
  const memberCount = peers.length + (endpoint.self ? 1 : 0);
  const onlineCount = peers.filter((p) => p.online).length + (endpoint.self?.online ? 1 : 0);

  return (
    <div
      onContextMenu={onContextMenu}
      className={cn(
        'flex flex-col rounded-xl bg-card-background transition-opacity',
        !endpoint.enabled && 'opacity-60',
      )}
    >
      <div onClick={onToggle} className={'flex cursor-pointer items-center gap-3 px-3 py-2.5'}>
        <ProviderFaviconBadge
          provider={endpoint.provider}
          status={
            live
              ? { outline: 'outline-emerald-400', dot: 'bg-emerald-400', pulse: true }
              : { outline: 'outline-text-secondary/40', dot: 'bg-text-secondary/40' }
          }
        />

        <div className={'flex min-w-0 flex-1 flex-col gap-1'}>
          <div className={'flex min-w-0 items-center gap-1.5'}>
            <span title={meta.label} className={'truncate text-xs font-semibold text-text-primary'}>{endpoint.label}</span>
            {endpoint.deviceName && endpoint.provider !== 'zerotier' && (
              <span className={'truncate text-[11px] text-text-secondary'}>{endpoint.deviceName}</span>
            )}
          </div>
          <div className={'flex min-w-0 items-center gap-2 px-1 font-mono text-[11px] text-text-secondary'}>
            <span className={'truncate'}>
              {endpoint.provider === 'zerotier' ? endpoint.networkId : `${endpoint.address}:${endpoint.port}`}
            </span>
            <span
              title={`${onlineCount}/${memberCount} devices online`}
              className={'ml-auto flex shrink-0 items-center gap-1 rounded-md bg-text-secondary/10 px-1.5 py-0.5 text-[10px] font-semibold text-text-secondary'}
            >
              <Users className={'h-3 w-3'} />
              {onlineCount}/{memberCount}
            </span>
          </div>
        </div>

        <ChevronDown
          className={cn('h-3.5 w-3.5 shrink-0 text-text-secondary transition-transform', expanded && 'rotate-180')}
        />
      </div>

      {expanded && (
        <div className={'flex flex-col gap-0.5 border-t border-border px-1.5 py-1.5'}>
          {endpoint.self && <PeerRow peer={endpoint.self} isSelf />}
          {peers.length === 0 ? (
            <span className={'px-2 py-2 text-center text-[11px] text-text-secondary'}>No other peers connected.</span>
          ) : (
            peers.map((p) => <PeerRow key={p.id} peer={p} />)
          )}
        </div>
      )}
    </div>
  );
}

// ─── Component ───────────────────────────────────────────────────────────────
export function EndpointList({ query, filter, onAdd, onEdit, onDelete }: EndpointListProps) {
  const endpoints = useDevicesStore((s) => s.endpoints);
  const hostRunning = useDevicesStore((s) => s.host.running);
  const update = useDevicesStore((s) => s.updateEndpoint);
  const [menu, setMenu] = useState<MenuState>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [qrTarget, setQrTarget] = useState<HostEndpoint | null>(null);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (e: HostEndpoint) =>
      !q || [e.label, e.address, e.networkId, PROVIDERS[e.provider].label].some((v) => v?.toLowerCase().includes(q));
    return PROVIDER_IDS.filter((id) => filter === 'all' || id === filter)
      .map((id) => ({ id, items: endpoints.filter((e) => e.provider === id && match(e)) }))
      .filter((g) => g.items.length > 0);
  }, [endpoints, query, filter]);

  const target = menu ? endpoints.find((e) => e.id === menu.id) : undefined;
  const entries: MenuEntry[] = target
    ? [
        { label: 'Edit endpoint', icon: <Pencil className={'h-3.5 w-3.5'} />, onClick: () => onEdit(target) },
        { label: 'Copy URL', icon: <Copy className={'h-3.5 w-3.5'} />, onClick: () => copy(endpointUrl(target)) },
        { label: 'Copy address', icon: <Copy className={'h-3.5 w-3.5'} />, onClick: () => copy(target.address) },
        ...(target.provider === 'zerotier' && target.networkId
          ? [{ label: 'Show QR code', icon: <QrCode className={'h-3.5 w-3.5'} />, onClick: () => setQrTarget(target) }]
          : []),
        {
          label: target.enabled ? 'Disable' : 'Enable',
          icon: <Power className={'h-3.5 w-3.5'} />,
          onClick: () => update(target.id, { enabled: !target.enabled }),
        },
        { label: 'Remove endpoint', icon: <Trash2 className={'h-3.5 w-3.5'} />, onClick: () => onDelete(target), variant: 'error', separatorBefore: true },
      ]
    : [];

  return (
    <>
      {groups.length === 0 && (
        <EmptyState
          kind={'endpoints'}
          title={endpoints.length === 0 ? 'No endpoints yet' : 'No endpoints match'}
          hint={
            endpoints.length === 0
              ? 'Click + to expose this laptop to your phones.'
              : 'Try a different search or filter.'
          }
        />
      )}

      {groups.map(({ id, items }) => (
        <div key={id} className={'flex flex-col gap-2'}>
          <div className={'flex items-center gap-2 px-1 pt-1'}>
            <ProviderLabel provider={id} />
            <span className={'rounded-md bg-card-background px-1.5 font-mono text-[10px] text-text-secondary'}>{items.length}</span>
            <IconButton title={`Add ${PROVIDERS[id].label} endpoint`} onClick={() => onAdd(id)} className={'ml-auto h-6 w-6'}>
              <Plus className={'h-3.5 w-3.5'} />
            </IconButton>
          </div>
          {items.map((e) => (
            <EndpointCard
              key={e.id}
              endpoint={e}
              hostRunning={hostRunning}
              expanded={expandedId === e.id}
              onToggle={() => setExpandedId((cur) => (cur === e.id ? null : e.id))}
              onContextMenu={(ev) => {
                ev.preventDefault();
                setMenu({ id: e.id, pos: { top: ev.clientY, left: ev.clientX } });
              }}
            />
          ))}
        </div>
      ))}

      {menu && target && <RowContextMenu position={menu.pos} entries={entries} onClose={() => setMenu(null)} />}

      {qrTarget?.networkId && (
        <QrModal
          isOpen
          onClose={() => setQrTarget(null)}
          networkId={qrTarget.networkId}
          name={qrTarget.label}
        />
      )}
    </>
  );
}