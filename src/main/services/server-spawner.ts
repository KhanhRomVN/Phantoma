/**
 * ------------------------------------------------------------------
 * Server Spawner (packaged build only)
 * ------------------------------------------------------------------
 * Fork mọi thư mục trong resources/services, entry lấy từ package.json `main`.
 * core chạy trước, các service còn lại đăng ký vào core.
 * Kill tất cả khi app quit. Dev mode: service chạy ngoài.
 * ------------------------------------------------------------------
 */

import { app, utilityProcess, UtilityProcess } from 'electron';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { findCore } from '../utils/gateway-register';

const DEV_GRANT_SECRET = 'phantoma-dev-grant-secret-3f9a1c7e5b2d4086';


// ASSUMED: Lazy initialization để tránh lỗi khi app chưa ready
let grantSecret: string | null = null;
export const getGrantSecret = (): string =>
  (grantSecret ??=
    process.env.CODE_GRANT_SECRET || (app.isPackaged ? crypto.randomBytes(32).toString('hex') : DEV_GRANT_SECRET));

const children = new Map<string, UtilityProcess>();
let coreUrl: string | null = null;

const servicesRoot = (): string => path.join(process.resourcesPath, 'services');

function serviceEnv(): Record<string, string> {
  return {
    ENV: 'production',
    PORT: '0',
    GATEWAY_ALLOW_REMOTE: 'true',
    CODE_GRANT_SECRET: getGrantSecret(),
    CODE_LEGACY_TERMINAL_HISTORY_DIR: path.join(app.getPath('userData'), 'terminal-history'),
    CODE_JS_DEBUG_DIR: path.join(process.resourcesPath, 'resources', 'js-debug'),
    CODE_DESIGN_NODE_PATH: path.join(app.getAppPath(), 'node_modules'),
    KITSU_DATA_DIR: path.join(app.getPath('home'), '.phantoma', 'kitsu'),
  };
}

function spawn(key: string, entry: string): void {
  if (children.has(key)) return;
  const child = utilityProcess.fork(entry, [], { env: { ...process.env, ...serviceEnv() }, stdio: 'ignore' });
  children.set(key, child);
  child.once('exit', () => {
    if (children.get(key) === child) children.delete(key);
  });
}

function spawnService(name: string): void {
  const dir = path.join(servicesRoot(), name);
  const { main } = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  spawn(name, path.join(dir, main));
  const worker = path.join(dir, 'dist', 'worker.main.js');
  if (fs.existsSync(worker)) spawn(`${name}:worker`, worker);
}

function spawnAllServices(): void {
  if (!app.isPackaged) return;
  for (const name of fs.readdirSync(servicesRoot())) {
    if (name !== 'core') spawnService(name);
  }
}

/** Core là bắt buộc: throw nếu không health-check được. */
export async function startShellServer(timeoutMs = 15000): Promise<void> {
  if (app.isPackaged) spawnService('core');
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const url = await findCore();
    if (url) {
      coreUrl = url;
      process.env.GATEWAY_URL = url;
      spawnAllServices();
      return;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('[ServerSpawner] phantoma-core health check failed');
}

/** Tìm gateway liên tục, kể cả khi core bật muộn hoặc khởi động lại. */
export async function watchCore(intervalMs = 3000): Promise<void> {
  let warned = false;
  for (;;) {
    if (!coreUrl || (await findCore()) !== coreUrl) {
      try {
        await startShellServer();
        warned = false;
      } catch (error) {
        if (!warned) console.warn('[ServerSpawner] phantoma-core not found, retrying', error);
        warned = true;
      }
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}

export async function getServiceUrls(): Promise<Record<string, string>> {
  if (!coreUrl) return {};
  try {
    const res = await fetch(`${coreUrl}/api/v1/gateway/services`, { signal: AbortSignal.timeout(3000) });
    const body = (await res.json()) as { data: { service: string; port: number }[] };
    const urls: Record<string, string> = { gateway: coreUrl };
    for (const { service, port } of body.data) {
      const name = service === 'aiweb2api' ? service : /^phantoma-(code|emulate|kitsu|profile|proxy|recon)/.exec(service)?.[1];
      if (name) urls[name] = `http://127.0.0.1:${port}`;
    }
    return urls;
  } catch {
    return {};
  }
}

/** Trả URL của service, spawn lại service đã thoát và chờ nó đăng ký. */
export async function startService(name: string, timeoutMs = 15000): Promise<string> {
  let url = (await getServiceUrls())[name];
  if (url) return url;
  if (coreUrl) spawnAllServices();
  const deadline = Date.now() + (app.isPackaged ? timeoutMs : 0);
  while (!url && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 300));
    url = (await getServiceUrls())[name];
  }
  if (!url) throw new Error(`[ServerSpawner] ${name} is not registered to gateway`);
  return url;
}

export function stopServers(): void {
  children.forEach((child) => child.kill());
  children.clear();
}
