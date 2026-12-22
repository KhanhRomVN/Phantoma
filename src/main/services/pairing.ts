import { randomBytes, randomInt } from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import os from 'os';
import { getPorts } from './server-spawner';
import { addPaired } from './paired-devices';

export interface PairedDevice {
  deviceId: string;
  name: string;
  platform: string;
  model: string;
  ip: string;
}

export interface PairingHost {
  name: string;
  ip: string;
  os: string;
}

export interface PairingSession {
  token: string;
  port: number;
  addresses: string[];
  pin: string;
  expiresAt: number;
}

export interface PairingHandlers {
  onPending: (device: PairedDevice, host: PairingHost) => void;
  onPaired: (device: PairedDevice) => void;
  onRejected: () => void;
}

type PairState = 'waiting' | 'pending' | 'confirmed' | 'rejected';

// ASSUMED: one-time token, expires after 5 minutes
const PAIR_TTL_MS = 5 * 60 * 1000;
// ASSUMED: a finished session stays readable for 30 seconds so the phone can still poll its result
const FINISHED_TTL_MS = 30 * 1000;

let current: {
  token: string;
  pin: string;
  expiresAt: number;
  handlers: PairingHandlers;
  state: PairState;
  device: PairedDevice | null;
  host: PairingHost | null;
} | null = null;

let finished: { token: string; state: PairState; until: number } | null = null;

const VIRTUAL_IFACE = /^(docker|br-|veth|virbr|vmnet|vboxnet|tailscale|zt|tun|tap|utun|wg)/i;
const PREFERRED_IFACE = /^(wl|wi-?fi|en|eth)/i;

// ASSUMED: chỉ trả về 1 IP LAN vật lý (bỏ docker/VPN/VM theo tên interface); nâng cấp: đọc default route để chính xác hơn
const lanAddresses = (): string[] => {
  const candidates = Object.entries(os.networkInterfaces()).flatMap(([name, list]) =>
    (list ?? [])
      .filter((i) => i.family === 'IPv4' && !i.internal)
      .map((i) => ({ name, address: i.address })),
  );
  const physical = candidates.filter((c) => !VIRTUAL_IFACE.test(c.name));
  const best = physical.find((c) => PREFERRED_IFACE.test(c.name)) ?? physical[0] ?? candidates[0];
  return best ? [best.address] : [];
};

export function startPairing(port: number, handlers: PairingHandlers): PairingSession {
  const token = randomBytes(8).toString('hex');
  const pin = String(randomInt(0, 1000000)).padStart(6, '0');
  const expiresAt = Date.now() + PAIR_TTL_MS;
  current = { token, pin, expiresAt, handlers, state: 'waiting', device: null, host: null };
  return { token, pin, port, addresses: lanAddresses(), expiresAt };
}

export function stopPairing(): void {
  current = null;
}

export function confirmPairing(): boolean {
  if (!current || current.state !== 'pending' || !current.device) return false;
  current.state = 'confirmed';
  finished = { token: current.token, state: 'confirmed', until: Date.now() + FINISHED_TTL_MS };
  addPaired(current.device.deviceId);
  current.handlers.onPaired(current.device);
  return true;
}

export function rejectPairing(): boolean {
  if (!current || current.state !== 'pending') return false;
  current.state = 'rejected';
  finished = { token: current.token, state: 'rejected', until: Date.now() + FINISHED_TTL_MS };
  current.handlers.onRejected();
  return true;
}

const readBody = (req: IncomingMessage): Promise<Record<string, unknown>> =>
  new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 4096) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw) as Record<string, unknown>);
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });

const text = (value: unknown, fallback: string): string =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, 80) : fallback;

const platformFromUa = (ua: string): string => (/iphone|ipad|ios/i.test(ua) ? 'ios' : /android/i.test(ua) ? 'android' : 'unknown');

const json = (res: ServerResponse, status: number, body: object): void => {
  res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
};

// ASSUMED: one endpoint runs the whole handshake on /pair?token=...
// - no action: submit PIN + device info → state becomes 'pending' and waits for a confirm on either device
// - action=status (GET): poll the state; action=confirm | reject (POST, needs PIN): decide from the phone
export async function handlePair(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.writeHead(405).end();
    return;
  }
  const session = current;
  const url = new URL(req.url ?? '', 'http://localhost');
  const action = url.searchParams.get('action');

  if (action === 'status') {
    const state = session ? session.state : finished && Date.now() < finished.until ? finished.state : null;
    if (!state) {
      json(res, 403, { ok: false, error: 'invalid-or-expired-token' });
      return;
    }
    json(res, 200, { ok: true, state });
    return;
  }

  if (!session || Date.now() > session.expiresAt) {
    json(res, 403, { ok: false, error: 'invalid-or-expired-token' });
    return;
  }
  const body = req.method === 'POST' ? await readBody(req) : {};
  const pin = String(body.pin ?? url.searchParams.get('pin') ?? '');
  if (pin !== session.pin) {
    json(res, 403, { ok: false, error: 'invalid-pin' });
    return;
  }

  if (action === 'confirm' || action === 'reject') {
    if (req.method !== 'POST') {
      res.writeHead(405).end();
      return;
    }
    const ok = action === 'confirm' ? confirmPairing() : rejectPairing();
    json(res, ok ? 200 : 409, { ok, state: session.state });
    return;
  }

  if (session.state !== 'waiting') {
    json(res, 409, { ok: false, error: 'busy' });
    return;
  }
  const platform = text(body.platform, platformFromUa(String(req.headers['user-agent'] ?? '')));
  const device: PairedDevice = {
    name: text(body.name, platform === 'ios' ? 'iPhone' : platform === 'android' ? 'Android' : 'Mobile'),
    platform,
    model: text(body.model, platform),
    deviceId: text(body.deviceId, ''),
    ip: (req.socket.remoteAddress ?? '').replace(/^::ffff:/, ''),
  };
  const host: PairingHost = {
    name: os.hostname(),
    ip: (req.socket.localAddress ?? '').replace(/^::ffff:/, ''),
    os: os.platform(),
  };
  session.state = 'pending';
  session.device = device;
  session.host = host;
  session.handlers.onPending(device, host);
  json(res, 200, { ok: true, state: 'pending', host: host.name, hostIp: host.ip, os: host.os, gatewayPort: getPorts().server });
}