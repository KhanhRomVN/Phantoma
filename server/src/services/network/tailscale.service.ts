/**
 * ------------------------------------------------------------------
 * Tailscale Service
 * ------------------------------------------------------------------
 * Quét trạng thái Tailscale qua CLI `tailscale status --json`.
 * Trả về node của máy này (self) và các peer trong tailnet.
 * ------------------------------------------------------------------
 */

import { execFile } from 'child_process';
import { promisify } from 'util';

const run = promisify(execFile);

// ASSUMED: đường dẫn CLI mặc định theo từng OS, ưu tiên `tailscale` trong PATH
const CANDIDATES =
  process.platform === 'win32'
    ? ['tailscale', 'C:\\Program Files\\Tailscale\\tailscale.exe']
    : process.platform === 'darwin'
      ? ['tailscale', '/Applications/Tailscale.app/Contents/MacOS/Tailscale']
      : ['tailscale'];

interface RawNode {
  ID?: string;
  HostName?: string;
  DNSName?: string;
  OS?: string;
  TailscaleIPs?: string[];
  Online?: boolean;
  Active?: boolean;
  LastSeen?: string;
  CurAddr?: string;
  Relay?: string;
  RxBytes?: number;
  TxBytes?: number;
  ExitNode?: boolean;
  Tags?: string[];
}

interface RawStatus {
  BackendState?: string;
  Self?: RawNode;
  Peer?: Record<string, RawNode>;
  CurrentTailnet?: { Name?: string };
}

export interface TailscalePeer {
  id: string;
  name: string;
  os: string;
  ip: string;
  online: boolean;
  active: boolean;
  lastSeen: string | null;
  details: { label: string; value: string }[];
}

export interface TailscaleScan {
  state: 'ok' | 'not-installed' | 'stopped' | 'error';
  message?: string;
  self?: { name: string; ip: string; os: string; tailnet: string };
  peers: TailscalePeer[];
}

const ipv4 = (ips?: string[]): string => ips?.find((ip) => !ip.includes(':')) ?? ips?.[0] ?? '';

const bytes = (n?: number): string => {
  if (!n) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  return `${(n / 1024 ** i).toFixed(i ? 1 : 0)} ${units[i]}`;
};

const toDetails = (node: RawNode): TailscalePeer['details'] => {
  const rows: TailscalePeer['details'] = [];
  if (node.Online) {
    rows.push({
      label: 'Route',
      value: node.CurAddr ? `Direct ${node.CurAddr}` : node.Relay ? `Relay ${node.Relay}` : 'Idle',
    });
  }
  if (node.RxBytes || node.TxBytes) {
    rows.push({ label: 'Traffic', value: `↓ ${bytes(node.RxBytes)} · ↑ ${bytes(node.TxBytes)}` });
  }
  if (node.ExitNode) rows.push({ label: 'Role', value: 'Exit node' });
  if (node.Tags?.length) rows.push({ label: 'Tags', value: node.Tags.join(', ') });
  return rows;
};

const toPeer = (id: string, node: RawNode): TailscalePeer => {
  const seen = node.LastSeen && !node.LastSeen.startsWith('0001') ? node.LastSeen : null;
  return {
    id: node.ID ?? id,
    name: node.HostName || node.DNSName?.split('.')[0] || id,
    os: (node.OS ?? '').toLowerCase(),
    ip: ipv4(node.TailscaleIPs),
    online: Boolean(node.Online),
    active: Boolean(node.Active),
    lastSeen: seen,
    details: toDetails(node),
  };
};

export class TailscaleService {
  async scan(): Promise<TailscaleScan> {
    try {
      const status = await this.readStatus();
      if (status === 'not-installed') {
        return { state: 'not-installed', message: 'Tailscale CLI not found', peers: [] };
      }
      if (status.BackendState !== 'Running' || !status.Self) {
        return {
          state: 'stopped',
          message: `Tailscale is ${status.BackendState ?? 'not running'}`,
          peers: [],
        };
      }
      const self = toPeer('self', status.Self);
      return {
        state: 'ok',
        self: { name: self.name, ip: self.ip, os: self.os, tailnet: status.CurrentTailnet?.Name ?? '' },
        peers: Object.entries(status.Peer ?? {}).map(([id, node]) => toPeer(id, node)),
      };
    } catch (e) {
      return { state: 'error', message: e instanceof Error ? e.message : String(e), peers: [] };
    }
  }

  private async readStatus(): Promise<RawStatus | 'not-installed'> {
    for (const bin of CANDIDATES) {
      try {
        const { stdout } = await run(bin, ['status', '--json'], {
          timeout: 5000,
          maxBuffer: 5 * 1024 * 1024,
        });
        return JSON.parse(stdout) as RawStatus;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT') continue;
        throw e;
      }
    }
    return 'not-installed';
  }
}