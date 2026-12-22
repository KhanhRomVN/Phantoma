// ─── Types ───────────────────────────────────────────────────────────────────
import type { VpnProvider } from './devices.types';

export type DeviceStatus = 'online' | 'idle' | 'offline';
export type ConnectionKind = 'lan' | VpnProvider;
export type DeviceKind = 'laptop' | 'desktop' | 'phone' | 'tablet' | 'server' | 'router';

export interface DeviceConnection {
  kind: ConnectionKind;
  address: string;
}

export interface NetworkDevice {
  id: string;
  name: string;
  vendor: string;
  kind: DeviceKind;
  status: DeviceStatus;
  connections: DeviceConnection[];
  deviceId?: string;
  ping?: number;
}

