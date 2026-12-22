import { app, ipcMain, utilityProcess, UtilityProcess } from 'electron';
import crypto from 'crypto';
import net from 'net';
import os from 'os';
import path from 'path';

import type { KitsuHostRequest, KitsuHostResponse } from '../../renderer/src/modules/Kitsu/kitsu-dependencies.types';

const METHODS = ['GET', 'POST', 'PATCH', 'DELETE'];

interface Connection {
  baseUrl: string;
  token: string;
}

let proc: UtilityProcess | null = null;
let worker: UtilityProcess | null = null;
let starting: Promise<Connection> | null = null;

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as net.AddressInfo;
      server.close(() => resolve(port));
    });
  });
}

async function start(): Promise<Connection> {
  const root = app.isPackaged ? process.resourcesPath : process.cwd();
  const port = await findFreePort();
  const token = crypto.randomBytes(32).toString('hex');
  const connection = { baseUrl: `http://127.0.0.1:${port}`, token };
  const child = utilityProcess.fork(path.join(root, 'kistu', 'dist', 'main.js'), [], {
    env: { ...process.env, KITSU_HOST: '127.0.0.1', KITSU_PORT: String(port), KITSU_TOKEN: token, KITSU_DATA_DIR: path.join(os.homedir(), '.phantoma', 'kitsu') },
    stdio: 'inherit',
  });
  proc = child;
  worker ??= utilityProcess.fork(path.join(root, 'kistu', 'dist', 'worker.main.js'), [], {
    env: { ...process.env, KITSU_DATA_DIR: path.join(os.homedir(), '.phantoma', 'kitsu') },
    stdio: 'inherit',
  });
  const currentWorker = worker;
  currentWorker.once('exit', () => {
    if (worker === currentWorker) worker = null;
  });
  let exited = false;
  child.once('exit', () => {
    exited = true;
    if (proc !== child) return;
    proc = null;
    starting = null;
  });

  const deadline = Date.now() + 15000;
  while (!exited && Date.now() < deadline) {
    try {
      const res = await fetch(`${connection.baseUrl}/api/v1/health`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) return connection;
    } catch {
      // server chưa sẵn sàng
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  child.kill();
  throw new Error('Kitsu server did not become healthy');
}

function ensureStarted(): Promise<Connection> {
  starting ??= start().catch((error) => {
    starting = null;
    throw error;
  });
  return starting;
}

async function request({ method, path: requestPath, body }: KitsuHostRequest): Promise<KitsuHostResponse> {
  if (!METHODS.includes(method)) throw new Error('Method not allowed');
  const { baseUrl, token } = await ensureStarted();
  const url = new URL(requestPath, baseUrl);
  if (url.origin !== baseUrl || !url.pathname.startsWith('/api/v1/')) throw new Error('Path not allowed');

  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  return { status: res.status, body: await res.json() };
}

export function setupKitsuHandlers(): void {
  ipcMain.handle('kitsu:request', (_event, input: KitsuHostRequest) => request(input));
}

export function stopKitsuServer(): void {
  worker?.kill();
  worker = null;
  proc?.kill();
  proc = null;
  starting = null;
}