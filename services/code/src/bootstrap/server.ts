/**
 * ------------------------------------------------------------------
 * Server Bootstrap
 * ------------------------------------------------------------------
 * Startup sequence of the Phantoma Code Service:
 *
 *   1. Welcome UI  → user confirms host/port
 *   2. Database    → open SQLite + run migrations
 *   3. Container   → wire repositories and services
 *   4. HTTP server → Express app
 *   5. Shutdown    → graceful SIGTERM / SIGINT handlers
 * ------------------------------------------------------------------
 */

import { getConfig } from '../config/server.config';
import { init as initDb, close as closeDb } from '../infrastructure/persistence/sqlite/connection';
import { runStartupTasks } from '../startup/startup.runner';
import { createApp } from '../app';
import type { Server } from 'http';
import { createContainer, Container } from './container';
import { printStarted } from '../startup/welcome.screen';
import { printPortInUseGuide } from '../startup/port-guide';

import { createLogger } from '../utils/logger.util';
import { isAlreadyRunning, registerToGateway } from '../utils/gateway-register';

const startupLogger = createLogger('Startup');

const SHUTDOWN_TIMEOUT_MS = 10000;

function closeHttpServer(server: Server): Promise<void> {
  return new Promise((resolve) => {
    server.close(() => resolve());
    server.closeIdleConnections();
  });
}

function registerShutdownHandlers(server: Server, container: Container): void {
  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;

    const forceExit = setTimeout(() => {
      startupLogger.error('Graceful shutdown timed out, forcing exit.');
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceExit.unref();

    try {
      await container.dispose();
      await closeHttpServer(server);
      closeDb();
      process.exit(0);
    } catch (error) {
      startupLogger.error('Graceful shutdown failed:', error);
      process.exit(1);
    }
  };
  process.on('SIGTERM', () => void shutdown());
  process.on('SIGINT', () => void shutdown());
}

export async function startServer(): Promise<void> {
  try {
    if (await isAlreadyRunning('phantoma-code-server')) process.exit(0);

    // 1. Show welcome UI and get user-selected address
    const cfg = getConfig();
    const host = cfg.host;

    // 2. Initialize database
    startupLogger.info('Initializing database...', { path: cfg.dbPath });
    initDb(cfg.dbPath);
    startupLogger.info('Database initialized successfully.');

    // 3. Wire dependencies and build the Express app
    const container = createContainer(cfg.dataDir);
    const app = createApp(container.apiControllers);
    startupLogger.info('Code API routes mounted.');

    // 4. Start listening
    const server = app.listen(0, host, () => {
      const { port } = server.address() as import('net').AddressInfo;
      registerToGateway(port);
      printStarted(host, port);
      void runStartupTasks(container.startupTasks);
    });

    server.on('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE') {
        printPortInUseGuide(0);
        process.exit(1);
      }
      startupLogger.error('Server error:', err);
    });

    container.attachRealtime(server);
    registerShutdownHandlers(server, container);
  } catch (error) {
    startupLogger.error('[Code Service] Failed to start service:', error);
    process.exit(1);
  }
}