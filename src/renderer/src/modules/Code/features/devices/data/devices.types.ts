// ─── Types ───────────────────────────────────────────────────────────────────
export type VpnProvider = 'tailscale' | 'zerotier' | 'netbird' | 'cloudflare';
export type DeviceStatus = 'online' | 'idle' | 'offline';
export type DevicePlatform = 'ios' | 'android';

export interface HostInfo {
  name: string;
  running: boolean;
}

export interface HostEndpoint {
  id: string;
  label: string;
  provider: VpnProvider;
  address: string;
  port: number;
  networkId?: string;
  enabled: boolean;
  deviceName?: string;
  peers?: EndpointPeer[];
  self?: EndpointPeer;
}

export interface EndpointPeer {
  id: string;
  name: string;
  ip: string;
  online: boolean;
  os?: string;
  detail?: string;
}

export interface MobileDevice {
  id: string;
  name: string;
  platform: DevicePlatform;
  model: string;
  endpointId: string | null;
  ip: string;
  status: DeviceStatus;
  lastSeen: string;
  appVersion: string;
  activeSession?: string;
}

export interface ProviderMeta {
  label: string;
  domain: string;
  soft: string;
  dot: string;
  text: string;
}

export type EndpointDraft = Omit<HostEndpoint, 'id'>;
export type DeviceDraft = Pick<MobileDevice, 'name' | 'platform' | 'model' | 'endpointId' | 'ip'>;

// ─── Constants ───────────────────────────────────────────────────────────────
export const PROVIDERS: Record<VpnProvider, ProviderMeta> = {
  tailscale: { label: 'Tailscale', domain: 'tailscale.com', soft: 'bg-sky-400/10 text-sky-400', dot: 'bg-sky-400', text: 'text-sky-400' },
  zerotier: { label: 'ZeroTier', domain: 'zerotier.com', soft: 'bg-amber-400/10 text-amber-400', dot: 'bg-amber-400', text: 'text-amber-400' },

  netbird: { label: 'NetBird', domain: 'netbird.io', soft: 'bg-emerald-400/10 text-emerald-400', dot: 'bg-emerald-400', text: 'text-emerald-400' },
  cloudflare: { label: 'Cloudflare', domain: 'cloudflare.com', soft: 'bg-orange-400/10 text-orange-400', dot: 'bg-orange-400', text: 'text-orange-400' },
};

export const PROVIDER_IDS = Object.keys(PROVIDERS) as VpnProvider[];

// ─── Helpers ─────────────────────────────────────────────────────────────────
export const endpointUrl = (e: Pick<HostEndpoint, 'address' | 'port'>): string =>
  `http://${e.address}:${e.port}`;

export const countOnline = (list: MobileDevice[]): number =>
  list.filter((d) => d.status !== 'offline').length;

export const isValidPort = (n: number): boolean => Number.isInteger(n) && n > 0 && n < 65536;

// ─── Tailscale scan ──────────────────────────────────────────────────────────
// ASSUMED: default port of the mobile server
export const DEFAULT_PORT = 3001;

export interface TailscalePeer {
  id: string;
  name: string;
  os: string;
  ip: string;
  online: boolean;
  active: boolean;
  lastSeen: string | null;
}

export interface TailscaleScan {
  state: 'ok' | 'not-installed' | 'stopped' | 'error';
  message?: string;
  self?: { name: string; ip: string; os: string; tailnet: string };
  peers: TailscalePeer[];
}

export type ScanStatus = 'idle' | 'loading' | TailscaleScan['state'];

// ─── ZeroTier scan ───────────────────────────────────────────────────────────
export interface ZeroTierNetwork {
  id: string;
  name: string;
  status: string;
  ip: string;
}

export interface ZeroTierScan {
  state: 'ok' | 'not-installed' | 'stopped' | 'needs-sudo' | 'error';
  message?: string;
  hostName?: string;
  nodeId?: string;
  networks: ZeroTierNetwork[];
  peers?: EndpointPeer[];
}