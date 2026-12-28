import cors from 'cors';
import express, { Express, Router } from 'express';
import { fail, ok } from './api/http/envelope';

import { errorHandler } from './api/middleware/error-handler.middleware';
import { requestId } from './api/middleware/request-id.middleware';
import type { ServerConfig } from './config/server.config';
import { createLogger } from './utils/logger.util';

const httpLogger = createLogger('HTTP');

export function createApp(config: ServerConfig, routes: Router[]): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestId);
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      if (req.originalUrl.endsWith('/health')) return;
      const line = `${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`;
      if (res.statusCode >= 500) httpLogger.warn(line);
      else httpLogger.info(line);
    });
    next();
  });

  app.use(
    cors({
      origin: '*',
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'phantoma-kitsu' });
  });

  app.use('/api/v1', express.json({ limit: '1mb' }));
  app.get('/api/v1/health', (_req, res) => ok(res, { status: 'ok', service: 'phantoma-kitsu' }));

  app.use('/api/v1', ...routes);

  app.use((_req, res) => fail(res, 404, 'NOT_FOUND', 'Route not found'));
  app.use(errorHandler);

  return app;
}