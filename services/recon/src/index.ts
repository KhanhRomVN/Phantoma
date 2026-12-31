/**
 * Recon Server
 * Standalone server for browser reconnaissance using CDP
 */
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import browserRoutes from './routes/browser.routes';
import targetRoutes from './routes/target.routes';
import { browserManager } from './services/browser-manager.service';
import { printStarted } from './utils/welcome';
import { isAlreadyRunning, registerToGateway } from './utils/gateway-register';

dotenv.config();

const DEFAULT_HOST = process.env.RECON_HOST || '127.0.0.1';

async function main() {
  if (await isAlreadyRunning('phantoma-recon-service')) process.exit(0);
  const host = DEFAULT_HOST;

  const app = express();

  // Middleware
  app.use(cors({ origin: '*' }));
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Health check
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'phantoma-recon-service' });
  });

  // API routes
  app.use('/api/browser', browserRoutes);
  app.use('/api/targets', targetRoutes);

  // Start server
  const server = app.listen(0, host, () => {
    const { port } = server.address() as import('net').AddressInfo;
    printStarted(host, port);
    registerToGateway(port);
  });

  // Graceful shutdown
  const shutdown = async () => {
    await browserManager.closeAll();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error('[Recon Server] Startup failed:', err);
  process.exit(1);
});
