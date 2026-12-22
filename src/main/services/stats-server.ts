import http from 'http';
import os from 'os';
import { handlePair } from './pairing';
import { isPaired } from './paired-devices';
import { getPorts } from './server-spawner';
import { app } from 'electron';
import { readFileSync, statfsSync, writeFileSync } from 'fs';
import type { AddressInfo } from 'net';
import { join, parse } from 'path';

// ASSUMED: nhớ cổng lần trước để máy đã ghép không phải ghép lại; bị chiếm thì lấy cổng ngẫu nhiên do OS cấp
const portFile = (): string => join(app.getPath('userData'), 'stats-port.txt');

const loadPort = (): number => {
  try {
    const n = Number(readFileSync(portFile(), 'utf8'));
    return Number.isInteger(n) && n > 0 && n < 65536 ? n : 0;
  } catch {
    return 0;
  }
};

const savePort = (port: number): void => {
  try {
    writeFileSync(portFile(), String(port));
  } catch {
    // ASSUMED: không ghi được thì lần sau lấy cổng mới, máy cũ phải ghép lại
  }
};

let ready: Promise<number> | null = null;

const snapshot = () =>
  os.cpus().reduce(
    (acc, c) => ({
      idle: acc.idle + c.times.idle,
      total: acc.total + Object.values(c.times).reduce((x, y) => x + y, 0),
    }),
    { idle: 0, total: 0 },
  );

let server: http.Server | null = null;
let prev = snapshot();
let cpuPercent = 0;

const sampleCpu = () => {
  const cur = snapshot();
  const total = cur.total - prev.total;
  cpuPercent = total > 0 ? Math.round((1 - (cur.idle - prev.idle) / total) * 100) : 0;
  prev = cur;
};

const diskPercent = (): number => {
  try {
    const s = statfsSync(parse(os.homedir()).root);
    return s.blocks > 0 ? Math.round((1 - s.bavail / s.blocks) * 100) : 0;
  } catch {
    return 0;
  }
};

const diskBytes = (): { diskTotal: number; diskUsed: number } => {
  try {
    const s = statfsSync(parse(os.homedir()).root);
    return { diskTotal: s.blocks * s.bsize, diskUsed: (s.blocks - s.bavail) * s.bsize };
  } catch {
    return { diskTotal: 0, diskUsed: 0 };
  }
};

const payload = () => ({
  cores: os.cpus().length,
  memTotal: os.totalmem(),
  memUsed: os.totalmem() - os.freemem(),
  uptime: Math.round(os.uptime()),
  osName: `${os.type()} ${os.release()}`,
  ...diskBytes(),
  name: os.hostname(),
  platform: os.platform(),
  cpu: cpuPercent,
  ram: Math.round((1 - os.freemem() / os.totalmem()) * 100),
  disk: diskPercent(),
  agent: '1.0.0',
  gatewayPort: getPorts().server,
});

export interface ClientSeen {
  ip: string;
  deviceId: string;
  name: string;
  paired: boolean;
}

let onClientSeen: ((client: ClientSeen) => void) | null = null;

export const setClientSeenListener = (fn: (client: ClientSeen) => void): void => {
  onClientSeen = fn;
};

// ASSUMED: chưa có token, CORS mở; chỉ máy đã authorize trong network ZeroTier mới gọi tới được
export function startStatsServer(): Promise<number> {
  if (ready) return ready;
  setInterval(sampleCpu, 2000).unref();
  server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    // Bạn có thể xóa dòng này nếu chắc chắn không còn cần nữa
    console.log('[PairDebug] stats-server request', req.method, req.url?.split('?')[0], req.socket.remoteAddress);
    if (req.method === 'OPTIONS') {
      res.writeHead(204).end();
      return;
    }
    if (req.url?.split('?')[0] === '/pair') {
      void handlePair(req, res);
      return;
    }
    if (req.method === 'GET' && req.url?.split('?')[0] === '/stats') {
      const params = new URL(req.url ?? '', 'http://localhost').searchParams;
      const deviceId = params.get('device') ?? '';
      const paired = isPaired(deviceId);
      onClientSeen?.({
        ip: (req.socket.remoteAddress ?? '').replace(/^::ffff:/, ''),
        deviceId,
        name: params.get('name') ?? '',
        paired,
      });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ...payload(), paired }));
      return;
    }
    res.writeHead(404).end();
  });
  const srv = server;
  ready = new Promise<number>((resolve, reject) => {
    const bind = (port: number): void => {
      srv.once('error', (e: NodeJS.ErrnoException) => {
        if (port !== 0 && e.code === 'EADDRINUSE') {
          bind(0);
          return;
        }
        console.error('[StatsServer] listen failed', e);
        server = null;
        ready = null;
        reject(e);
      });
      srv.listen(port, '0.0.0.0', () => {
        const bound = (srv.address() as AddressInfo).port;
        savePort(bound);
        resolve(bound);
      });
    };
    bind(loadPort());
  });
  return ready;
}