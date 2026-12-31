/**
 * ------------------------------------------------------------------
 * Entry Point
 * ------------------------------------------------------------------
 * Khởi động Phantoma Express server: nạp env, hiển thị Welcome UI để chọn
 * host/port, dựng DI container, mở HTTP listener và đăng ký graceful shutdown.
 * ------------------------------------------------------------------
 */

// ── Config (side-effect import — nạp .env, phải đứng đầu) ──
import { config } from './config';

// ── Local ──
import {
  applyNetworkDefaults,
  registerProcessGuards,
  registerShutdownHandlers,
  startServer,
} from './bootstrap/server';
import { createContainer } from './bootstrap/container';
import { browserUpdateService } from './services/browser/browser-update.service';
import { DEFAULT_HOST, SERVICE_NAME } from './constants';
import { printStarted } from './startup/welcome.screen';
import { errorMessage } from './utils/error.util';
import { createLogger, F } from './utils/logger.util';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { AddressInfo } from 'net';

const logger = createLogger('Startup');

async function isCoreRunning(): Promise<boolean> {
  try {
    const file = path.join(os.homedir(), '.phantoma', 'gateway.json');
    const { url } = JSON.parse(fs.readFileSync(file, 'utf8')) as { url: string };
    const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(800) });
    const body = (await res.json()) as { data?: { service?: string } };
    return body.data?.service === SERVICE_NAME;
  } catch {
    return false;
  }
}

async function main(): Promise<void> {
  applyNetworkDefaults();

  if (await isCoreRunning()) process.exit(0);

  const container = createContainer();
  const server = await startServer(container, DEFAULT_HOST, config.port);
  const { port } = server.address() as AddressInfo;
  Object.assign(config, { port });

  const dir = path.join(os.homedir(), '.phantoma');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'gateway.json'), JSON.stringify({ url: `http://127.0.0.1:${port}` }));
  printStarted(DEFAULT_HOST, port);

  registerShutdownHandlers(server);
  registerProcessGuards();
  browserUpdateService
    .autoInstallIfMissing()
    .catch((err) => logger.warn('Auto-install browser failed', F('error', errorMessage(err))));
}

if (require.main === module) {
  main().catch((err) => {
    logger.error('Unhandled startup error', F('error', errorMessage(err)));
    process.exit(1);
  });
}
