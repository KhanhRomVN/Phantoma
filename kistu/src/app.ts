import express, { Express, NextFunction, Request, Response, Router } from 'express';
import { fail, ok } from './api/http/envelope';
import { requireToken } from './api/middleware/auth.middleware';
import { errorHandler } from './api/middleware/error-handler.middleware';
import { requestId } from './api/middleware/request-id.middleware';
import type { ServerConfig } from './config/server.config';

export function createApp(config: ServerConfig, routes: Router[]): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestId);

  app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin && !config.allowedOrigins.includes(origin)) {
      fail(res, 403, 'ORIGIN_NOT_ALLOWED', 'Origin not allowed');
      return;
    }
    next();
  });

  app.use('/api/v1', requireToken(config.token), express.json({ limit: '1mb' }));
  app.get('/api/v1/health', (_req, res) => ok(res, { status: 'ok', service: 'kitsu-server' }));

  app.use('/api/v1', ...routes);

  app.use((_req, res) => fail(res, 404, 'NOT_FOUND', 'Route not found'));
  app.use(errorHandler);

  return app;
}