/**
 * ------------------------------------------------------------------
 * Server Spawner (packaged build only)
 * ------------------------------------------------------------------
 * - Shell server (gateway/): spawn ngay khi app ready.
 * - Emulate server (`emulate/`): spawn ON-DEMAND khi renderer vào module Emulate
 *   (gọi IPC `runtime:start-emulate`). Idempotent — gọi lại khi đang chạy thì no-op.
 * Cả 2 dùng port trống ngẫu nhiên + Electron utilityProcess.fork (ABI Electron).
 * Kill tất cả khi app quit. Dev mode: no-op.
 * ------------------------------------------------------------------
 */

import { app, utilityProcess, UtilityProcess } from 'electron';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';

interface RuntimePorts {
  server: number;
  emulate: number;
  profile: number;
  proxy?: number;
  code?: number;
  recon?: number;
}

const DEV_GRANT_SECRET = 'phantoma-dev-grant-secret-3f9a1c7e5b2d4086';

// ASSUMED: Lazy initialization để tránh lỗi khi app chưa ready
let grantSecret: string | null = null;
const initGrantSecret = (): string => {
  if (!grantSecret) {
    grantSecret = process.env.CODE_GRANT_SECRET || (app.isPackaged ? crypto.randomBytes(32).toString('hex') : DEV_GRANT_SECRET);
  }
  return grantSecret;
};
export const getGrantSecret = (): string => initGrantSecret();

let currentPorts: RuntimePorts = { server: 0, emulate: 0, profile: 0 };
let serverProc: UtilityProcess | null = null;
let emulateProc: UtilityProcess | null = null;
let emulateStarting: Promise<RuntimePorts> | null = null;
let profileProc: UtilityProcess | null = null;
let profileStarting: Promise<RuntimePorts> | null = null;

function resourcesRoot(): string {
  return app.isPackaged ? process.resourcesPath : process.cwd();
}

function resolveServerEntry(baseDir: string, entryFile = 'index.js'): string {
  return path.join(baseDir, 'dist', entryFile);
}

function fork(entry: string, env: Record<string, string>, _label: string): UtilityProcess {
  const child = utilityProcess.fork(entry, [], {
    env: { ...process.env, ...env },
    stdio: 'ignore',
  });

  return child;
}

const DISCOVERY_FILE = path.join(os.homedir(), '.phantoma', 'gateway.json');
let gatewayUrl: string | null = null;

/** Gateway là bắt buộc: throw nếu không health-check được. Dev: gateway chạy ngoài. */
export async function startShellServer(timeoutMs = 15000): Promise<RuntimePorts> {
  if (app.isPackaged && !serverProc) {
    fs.rmSync(DISCOVERY_FILE, { force: true });
    const entry = resolveServerEntry(path.join(resourcesRoot(), 'gateway'), 'main.js');
    serverProc = fork(entry, { PORT: '0', GATEWAY_ALLOW_REMOTE: 'true', ENV: 'production' }, 'server');
  }
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const url: string = JSON.parse(fs.readFileSync(DISCOVERY_FILE, 'utf8')).url;
      const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(1000) });
      if (res.ok) {
        gatewayUrl = url;
        process.env.GATEWAY_URL = url;
        currentPorts = { ...currentPorts, server: Number(new URL(url).port) };
        return currentPorts;
      }
    } catch {
      // gateway chưa sẵn sàng
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('[ServerSpawner] Gateway health check failed');
}

export async function getServiceUrls(): Promise<Record<string, string>> {
  if (!gatewayUrl) return {};
  try {
    const res = await fetch(`${gatewayUrl}/api/v1/gateway/services`, { signal: AbortSignal.timeout(3000) });
    const body = (await res.json()) as { data: { service: string; port: number }[] };
    const urls: Record<string, string> = { gateway: gatewayUrl };
    for (const { service, port } of body.data) {
      const name = service === 'aiweb2api' ? service : /^phantoma-(code|emulate|kitsu|profile|proxy|recon)/.exec(service)?.[1];
      if (name) urls[name] = `http://127.0.0.1:${port}`;
    }
    return urls;
  } catch {
    return {};
  }
}

async function waitRegistered(name: 'emulate' | 'profile' | 'code' | 'recon' | 'proxy', timeoutMs = 15000): Promise<RuntimePorts> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const url = (await getServiceUrls())[name];
    if (url) {
      currentPorts = { ...currentPorts, [name]: Number(new URL(url).port) };
      return currentPorts;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`[ServerSpawner] ${name} did not register to gateway`);
}

/** Spawn emulate server theo yêu cầu (packaged only). Idempotent. */
export function startEmulateServer(): Promise<RuntimePorts> {
  if (!app.isPackaged) return getPorts();
  if (emulateProc) return Promise.resolve(currentPorts);
  if (emulateStarting) return emulateStarting;

  emulateStarting = (async () => {
    const emulateEntry = resolveServerEntry(path.join(resourcesRoot(), 'emulate'));
    emulateProc = fork(
      emulateEntry,
      { ENV: 'production' },
      'emulate',
    );
    return waitRegistered('emulate');
  })();

  return emulateStarting.finally(() => {
    emulateStarting = null;
  });
}

/** Spawn profile server theo yêu cầu (packaged only). Idempotent. */
export function startProfileServer(): Promise<RuntimePorts> {
  if (!app.isPackaged) return getPorts();
  if (profileProc) return Promise.resolve(currentPorts);
  if (profileStarting) return profileStarting;

  profileStarting = (async () => {
    const profileEntry = resolveServerEntry(path.join(resourcesRoot(), 'profile-server'));
    profileProc = fork(
      profileEntry,
      { ENV: 'production' },
      'profile-server',
    );
    return waitRegistered('profile');
  })();

  return profileStarting.finally(() => {
    profileStarting = null;
  });
}

let codeProc: UtilityProcess | null = null;
let codeStarting: Promise<RuntimePorts> | null = null;

/** Spawn code server theo yêu cầu (packaged only). Idempotent. */
export function startCodeServer(): Promise<RuntimePorts> {
  if (!app.isPackaged) return getPorts();
  if (codeProc) return Promise.resolve(currentPorts);
  if (codeStarting) return codeStarting;

  codeStarting = (async () => {
    const codeEntry = resolveServerEntry(path.join(resourcesRoot(), 'code'));
    codeProc = fork(
      codeEntry,
      {
        CODE_GRANT_SECRET: initGrantSecret(),
        CODE_LEGACY_TERMINAL_HISTORY_DIR: path.join(app.getPath('userData'), 'terminal-history'),
        CODE_JS_DEBUG_DIR: path.join(resourcesRoot(), 'resources', 'js-debug'),
        CODE_DESIGN_NODE_PATH: path.join(app.getAppPath(), 'node_modules'),
        ENV: 'production',
      },
      'code',
    );
    return waitRegistered('code');
  })();

  return codeStarting.finally(() => {
    codeStarting = null;
  });
}

let reconProc: UtilityProcess | null = null;
let reconStarting: Promise<RuntimePorts> | null = null;

/** Spawn recon server theo yêu cầu (packaged only). Idempotent. */
export function startReconServer(): Promise<RuntimePorts> {
  if (!app.isPackaged) return getPorts();
  if (reconProc) return Promise.resolve(currentPorts);
  if (reconStarting) return reconStarting;

  reconStarting = (async () => {
    const reconEntry = resolveServerEntry(path.join(resourcesRoot(), 'recon'));
    reconProc = fork(
      reconEntry,
      { RECON_HOST: '127.0.0.1', ENV: 'production' },
      'recon',
    );
    return waitRegistered('recon');
  })();

  return reconStarting.finally(() => {
    reconStarting = null;
  });
}

let proxyProc: UtilityProcess | null = null;
let proxyStarting: Promise<RuntimePorts> | null = null;

export function startProxyServer(): Promise<RuntimePorts> {
  if (!app.isPackaged || proxyProc) return getPorts();
  proxyStarting ??= (async () => {
    const entry = resolveServerEntry(path.join(resourcesRoot(), 'proxy'));
    proxyProc = fork(entry, { ENV: 'production' }, 'proxy');
    return waitRegistered('proxy');
  })().finally(() => {
    proxyStarting = null;
  });
  return proxyStarting;
}

export async function getPorts(): Promise<RuntimePorts> {
  for (const [name, url] of Object.entries(await getServiceUrls())) {
    const key = name === 'gateway' ? 'server' : name;
    currentPorts = { ...currentPorts, [key]: Number(new URL(url).port) };
  }
  return currentPorts;
}

interface KitsuConnection {
  baseUrl: string;
  token: string;
}

let kitsuProc: UtilityProcess | null = null;
let kitsuWorker: UtilityProcess | null = null;
let kitsuStarting: Promise<KitsuConnection> | null = null;
let kitsuConnection: KitsuConnection | null = null;

async function spawnKitsu(): Promise<KitsuConnection> {
  const token = crypto.randomBytes(32).toString('hex');
  const running = (await getServiceUrls()).kitsu;
  if (running) return { baseUrl: running, token };

  const distDir = path.join(resourcesRoot(), ...(app.isPackaged ? [] : ['services']), 'kitsu', 'dist');
  const dataEnv = { KITSU_DATA_DIR: path.join(app.getPath('home'), '.phantoma', 'kitsu') };

  const child = fork(
    path.join(distDir, 'main.js'),
    { ...dataEnv, KITSU_HOST: '127.0.0.1', KITSU_PORT: '0', KITSU_TOKEN: token, KITSU_ALLOWED_ORIGINS: process.env.ELECTRON_RENDERER_URL ? new URL(process.env.ELECTRON_RENDERER_URL).origin : 'null' },
    'kitsu',
  );
  kitsuProc = child;
  child.once('exit', () => {
    if (kitsuProc !== child) return;
    kitsuProc = null;
    kitsuConnection = null;
  });

  if (!kitsuWorker) {
    const worker = fork(path.join(distDir, 'worker.main.js'), dataEnv, 'kitsu-worker');
    kitsuWorker = worker;
    worker.once('exit', () => {
      if (kitsuWorker === worker) kitsuWorker = null;
    });
  }

  const deadline = Date.now() + 15000;
  while (kitsuProc === child && Date.now() < deadline) {
    try {
      const baseUrl = (await getServiceUrls()).kitsu;
      if (baseUrl) {
        const res = await fetch(`${baseUrl}/api/v1/health`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          kitsuConnection = { baseUrl, token };
          return kitsuConnection;
        }
      }
    } catch {
      // not ready
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  child.kill();
  throw new Error('[ServerSpawner] Kitsu server not healthy');
}

async function isAlive(baseUrl: string): Promise<boolean> {
  try {
    return (await fetch(`${baseUrl}/health`, { signal: AbortSignal.timeout(1000) })).ok;
  } catch {
    return false;
  }
}

export async function startKitsuServer(): Promise<KitsuConnection> {
  if (kitsuConnection && (await isAlive(kitsuConnection.baseUrl))) return kitsuConnection;
  kitsuConnection = null;
  kitsuStarting ??= spawnKitsu().finally(() => {
    kitsuStarting = null;
  });
  return kitsuStarting;
}

export function stopServers(): void {
  kitsuWorker?.kill();
  kitsuProc?.kill();
  kitsuWorker = null;
  kitsuProc = null;
  kitsuConnection = null;
  if (serverProc) serverProc.kill();
  proxyProc?.kill();
  proxyProc = null;
  if (emulateProc) emulateProc.kill();
  if (profileProc) profileProc.kill();
  if (codeProc) codeProc.kill();
  if (reconProc) reconProc.kill();
  reconProc = null;
  codeProc = null;
  serverProc = null;
  emulateProc = null;
  profileProc = null;
}

export async function startService(name: string): Promise<string> {
  const starters: Record<string, () => Promise<unknown>> = {
    code: startCodeServer,
    emulate: startEmulateServer,
    profile: startProfileServer,
    proxy: startProxyServer,
    recon: startReconServer,
  };
  await starters[name]?.();
  const url = (await getServiceUrls())[name];
  if (!url) throw new Error(`[ServerSpawner] ${name} is not registered to gateway`);
  return url;
}
