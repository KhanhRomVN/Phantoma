/**
 * ------------------------------------------------------------------
 * ZeroTier Service
 * ------------------------------------------------------------------
 * Quét ZeroTier qua CLI `zerotier-cli -j info|listnetworks|peers`.
 * Trả về các network mà máy này đang join cùng peer đang hoạt động.
 * ------------------------------------------------------------------
 */

import { execFile } from 'child_process';
import { hostname } from 'os';
import { promisify } from 'util';

const run = promisify(execFile);

// ASSUMED: đường dẫn CLI mặc định theo từng OS, ưu tiên `zerotier-cli` trong PATH
const CANDIDATES =
  process.platform === 'darwin' ? ['zerotier-cli', '/usr/local/bin/zerotier-cli'] : ['zerotier-cli'];

interface RawInfo {
  address?: string;
  online?: boolean;
}

interface RawNetwork {
  nwid?: string;
  name?: string;
  status?: string;
  assignedAddresses?: string[];
}

interface RawPeer {
  address?: string;
  role?: string;
  latency?: number;
  paths?: { active?: boolean }[];
}

export interface ZeroTierNetwork {
  id: string;
  name: string;
  status: string;
  ip: string;
}

export interface ZeroTierPeer {
  id: string;
  name: string;
  ip: string;
  online: boolean;
  detail?: string;
}

export interface ZeroTierScan {
  state: 'ok' | 'not-installed' | 'stopped' | 'needs-sudo' | 'error';
  message?: string;
  hostName?: string;
  nodeId?: string;
  networks: ZeroTierNetwork[];
  peers?: ZeroTierPeer[];
}

const ipv4 = (addrs?: string[]): string => {
  const found = addrs?.find((a) => !a.includes(':')) ?? addrs?.[0] ?? '';
  return found.split('/')[0];
};

const NEEDS_SUDO = /authtoken|permission denied|EACCES|not readable|incorrect password|try again/i;

export class ZeroTierService {
  async scan(sudoPassword?: string): Promise<ZeroTierScan> {
    const hostName = hostname();
    try {
      for (const bin of CANDIDATES) {
        try {
          const [info, networks, rawPeers] = await Promise.all([
            this.cli<RawInfo>(bin, ['info'], sudoPassword),
            this.cli<RawNetwork[]>(bin, ['listnetworks'], sudoPassword),
            this.cli<RawPeer[]>(bin, ['peers'], sudoPassword).catch((): RawPeer[] => []),
          ]);
          if (!info.online) {
            return {
              state: 'stopped',
              message: 'ZeroTier is offline',
              hostName,
              nodeId: info.address,
              networks: [],
            };
          }
          return {
            state: 'ok',
            hostName,
            nodeId: info.address,
            networks: networks.map((n) => ({
              id: n.nwid ?? '',
              name: n.name || n.nwid || '',
              status: n.status ?? '',
              ip: ipv4(n.assignedAddresses),
            })),
            peers: rawPeers
              .filter((p) => p.role === 'LEAF' && p.paths?.some((x) => x.active))
              .map((p) => ({
                id: p.address ?? '',
                name: p.address ?? '',
                ip: '',
                online: true,
              details: [],
                detail: p.latency !== undefined && p.latency >= 0 ? `${p.latency} ms` : undefined,
              })),
          };
        } catch (e) {
          const err = e as NodeJS.ErrnoException & { stdout?: string; stderr?: string };
          if (err.code === 'ENOENT') continue;
          if (NEEDS_SUDO.test(`${err.message} ${err.stdout ?? ''} ${err.stderr ?? ''}`)) {
            return {
              state: 'needs-sudo',
              message: sudoPassword ? 'Incorrect sudo password' : 'ZeroTier requires sudo',
              hostName,
              networks: [],
            };
          }
          throw e;
        }
      }
      return { state: 'not-installed', message: 'ZeroTier CLI not found', networks: [] };
    } catch (e) {
      return { state: 'error', message: e instanceof Error ? e.message : String(e), networks: [] };
    }
  }

  private async cli<T>(bin: string, args: string[], sudoPassword?: string): Promise<T> {
    const opts = { timeout: 5000, maxBuffer: 5 * 1024 * 1024, shell: process.platform === 'win32' };
    if (!sudoPassword || process.platform === 'win32') {
      const { stdout } = await run(bin, ['-j', ...args], opts);
      return JSON.parse(stdout) as T;
    }
    const pending = run('sudo', ['-S', '-p', '', bin, '-j', ...args], opts);
    pending.child.stdin?.end(`${sudoPassword}\n`);
    const { stdout } = await pending;
    return JSON.parse(stdout) as T;
  }
}