// ─── Imports ─────────────────────────────────────────────────────────────────
import { ipcService } from '@renderer/services/ipc.service';
import { create } from 'zustand';
import {
  DEFAULT_PORT,
  type DeviceDraft,
  type DeviceStatus,
  type EndpointDraft,
  type HostEndpoint,
  type HostInfo,
  type MobileDevice,
  type ScanStatus,
  type TailscalePeer,
  type TailscaleScan,
  type ZeroTierScan,
} from '../data/devices.types';

import { getCodeServiceUrl } from '@renderer/modules/Code/code.api';

// ─── Types ───────────────────────────────────────────────────────────────────
import type { NetworkDevice } from '../data/network-devices.types';

interface DevicesState {
  host: HostInfo;
  endpoints: HostEndpoint[];
  devices: MobileDevice[];
  networkDevices: NetworkDevice[];
  scanStatus: ScanStatus;
  scanMessage?: string;
  needsSudo?: boolean;
  sudoMessage?: string;
  refresh: (sudoPassword?: string) => Promise<void>;
  setHost: (patch: Partial<HostInfo>) => void;
  addEndpoint: (draft: EndpointDraft) => void;
  updateEndpoint: (id: string, patch: Partial<EndpointDraft>) => void;
  removeEndpoint: (id: string) => void;
  addDevice: (draft: DeviceDraft) => void;
  updateDevice: (id: string, patch: Partial<DeviceDraft>) => void;
  removeDevice: (id: string) => void;
  addNetworkDevice: (device: NetworkDevice) => void;
  updateNetworkDevice: (id: string, patch: Partial<NetworkDevice>) => void;
  removeNetworkDevice: (id: string) => void;
  markClientSeen: (ip: string) => void;
  expireClients: () => void;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
async function requestNetwork<T>(provider: string, body?: object): Promise<T> {
  const response = await fetch(`${await getCodeServiceUrl()}/api/v1/network/${provider}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const result = await response.json();
  if (!result.success) throw new Error(result.error);
  return result.data as T;
}

const SCAN_PREFIX = 'ts-';
const SELF_ID = `${SCAN_PREFIX}self`;
const ZT_PREFIX = 'zt-';

const zeroTierEndpoints = (scan: ZeroTierScan): HostEndpoint[] =>
  scan.networks
    .filter((n) => n.ip)
    .map((n) => ({
      id: `${ZT_PREFIX}${n.id}`,
      label: n.name,
      provider: 'zerotier',
      address: n.ip,
      port: DEFAULT_PORT,
      networkId: n.id,
      enabled: n.status === 'OK',
      deviceName: scan.nodeId,
      peers: scan.peers,
      // ASSUMED: this machine is local, so its latency is 0 ms
      self: {
        id: scan.nodeId ?? '',
        name: scan.nodeId ?? '',
        ip: '',
        online: true,
        detail: '0 ms',
      },
    }));

const uid = (prefix: string) =>
  `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

const isMobile = (p: TailscalePeer) => p.os === 'ios' || p.os === 'android';

// ASSUMED: a client is considered offline after 30 seconds without a /stats call
const CLIENT_TTL_MS = 30000;
const clientSeenAt = new Map<string, number>();

const ago = (iso: string | null, online: boolean): string => {
  if (online) return 'Now';
  if (!iso) return 'Never';
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
};

const peerStatus = (p: TailscalePeer): DeviceStatus =>
  p.online ? (p.active ? 'online' : 'idle') : 'offline';

const peerToDevice = (p: TailscalePeer): MobileDevice => ({
  id: `${SCAN_PREFIX}${p.id}`,
  name: p.name,
  platform: p.os === 'ios' ? 'ios' : 'android',
  model: p.os === 'ios' ? 'iOS' : 'Android',
  endpointId: SELF_ID,
  ip: p.ip,
  status: peerStatus(p),
  lastSeen: ago(p.lastSeen, p.online),
  appVersion: '—',
});

const selfEndpoint = (
  self: NonNullable<TailscaleScan['self']>,
  peers: HostEndpoint['peers'],
): HostEndpoint => ({
  id: SELF_ID,
  label: self.tailnet || self.name,
  provider: 'tailscale',
  address: self.ip,
  port: DEFAULT_PORT,
  networkId: self.tailnet || undefined,
  enabled: true,
  deviceName: self.name,
  peers,
  self: { id: self.name, name: self.name, ip: self.ip, online: true, os: self.os },
});

// ─── Store ───────────────────────────────────────────────────────────────────
export const useDevicesStore = create<DevicesState>()((set) => ({
  host: { name: '', running: false },
  endpoints: [],
  devices: [],
  networkDevices: [],
  scanStatus: 'idle',
  scanMessage: undefined,
  refresh: async (sudoPassword) => {
    set({ scanStatus: 'loading', scanMessage: undefined });
    let scan: TailscaleScan;
    try {
      scan = await requestNetwork<TailscaleScan>('tailscale');
    } catch (e) {
      scan = { state: 'error', message: e instanceof Error ? e.message : String(e), peers: [] };
    }
    const scanZeroTier = async (pw?: string): Promise<ZeroTierScan> => {
      try {
        return await requestNetwork<ZeroTierScan>('zerotier', { sudoPassword: pw });
      } catch (e) {
        return {
          state: 'error',
          message: e instanceof Error ? e.message : String(e),
          networks: [],
        };
      }
    };
    let zt = await scanZeroTier(sudoPassword);
    if (zt.state === 'needs-sudo' && !sudoPassword) {
      const saved = (await ipcService.invoke('app:get-sudo-password')) as string | null;
      if (saved) zt = await scanZeroTier(saved);
    }
    // Bạn có thể xóa dòng này nếu chắc chắn không còn cần nữa
    console.log('[PairDebug] refresh result', {
      ts: scan.state,
      peers: scan.peers.length,
      mobilePeers: scan.peers.filter(isMobile).length,
      zt: zt.state,
    });
    set((s) => ({
      needsSudo: zt.state === 'needs-sudo',
      sudoMessage: zt.state === 'needs-sudo' ? zt.message : undefined,
      scanStatus: scan.state,
      scanMessage: scan.message,
      host: { name: scan.self?.name ?? s.host.name, running: scan.state === 'ok' },
      endpoints: [
        ...s.endpoints.filter((e) => !e.id.startsWith(SCAN_PREFIX) && !e.id.startsWith(ZT_PREFIX)),
        ...(scan.self
          ? [
              selfEndpoint(
                scan.self,
                scan.peers.map((p) => ({
                  id: p.id,
                  name: p.name,
                  ip: p.ip,
                  online: p.online,
                  os: p.os,
                })),
              ),
            ]
          : []),
        ...zeroTierEndpoints(zt),
      ],
      devices: [
        ...s.devices.filter((d) => !d.id.startsWith(SCAN_PREFIX)),
        ...scan.peers.filter(isMobile).map(peerToDevice),
      ],
    }));
  },
  setHost: (patch) => set((s) => ({ host: { ...s.host, ...patch } })),
  addEndpoint: (draft) => set((s) => ({ endpoints: [...s.endpoints, { ...draft, id: uid('e') }] })),
  updateEndpoint: (id, patch) =>
    set((s) => ({ endpoints: s.endpoints.map((e) => (e.id === id ? { ...e, ...patch } : e)) })),
  removeEndpoint: (id) =>
    set((s) => ({
      endpoints: s.endpoints.filter((e) => e.id !== id),
      devices: s.devices.map((d) =>
        d.endpointId === id ? { ...d, endpointId: null, status: 'offline' } : d,
      ),
    })),
  addDevice: (draft) =>
    set((s) => ({
      devices: [
        ...s.devices,
        { ...draft, id: uid('d'), status: 'offline', lastSeen: 'Never', appVersion: '—' },
      ],
    })),
  updateDevice: (id, patch) =>
    set((s) => ({ devices: s.devices.map((d) => (d.id === id ? { ...d, ...patch } : d)) })),
  removeDevice: (id) => set((s) => ({ devices: s.devices.filter((d) => d.id !== id) })),
  addNetworkDevice: (device) => set((s) => ({ networkDevices: [...s.networkDevices, device] })),
  updateNetworkDevice: (id, patch) =>
    set((s) => ({
      networkDevices: s.networkDevices.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    })),
  removeNetworkDevice: (id) =>
    set((s) => ({ networkDevices: s.networkDevices.filter((d) => d.id !== id) })),
  markClientSeen: (ip) => {
    if (!ip) return;
    clientSeenAt.set(ip, Date.now());
    set((s) => {
      const known = s.networkDevices.some((d) =>
        d.connections.some((c) => c.kind === 'lan' && c.address === ip),
      );
      if (!known) return s;
      return {
        networkDevices: s.networkDevices.map((d) =>
          d.connections.some((c) => c.kind === 'lan' && c.address === ip) && d.status !== 'online'
            ? { ...d, status: 'online' }
            : d,
        ),
      };
    });
  },
  expireClients: () => {
    const now = Date.now();
    set((s) => {
      let changed = false;
      const networkDevices = s.networkDevices.map((d) => {
        const lan = d.connections.find((c) => c.kind === 'lan');
        const seen = lan ? clientSeenAt.get(lan.address) : undefined;
        if (seen === undefined || d.status === 'offline' || now - seen < CLIENT_TTL_MS) return d;
        changed = true;
        return { ...d, status: 'offline' as const };
      });
      return changed ? { networkDevices } : s;
    });
  },
}));
