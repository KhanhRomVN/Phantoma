/**
 * ------------------------------------------------------------------
 * Root API Router
 * ------------------------------------------------------------------
 *   GET  /health
 * ------------------------------------------------------------------
 */

import { Router } from 'express';
import type { AppContainer } from '../../bootstrap/container';
import { API_PREFIX, HEALTH_PATH } from '../../constants';
import { createHealthRoutes } from './health.routes';

import { createGatewayRoutes } from './gateway.routes';
import { createLocalOnlyGuard } from '../middleware/local-only.middleware';
import { createBrowserUpdateRoutes } from './browser-update.routes';





export function createApiRouter(container: AppContainer): Router {
  const router = Router();

  router.use(HEALTH_PATH, createHealthRoutes());



  router.use(`${API_PREFIX}/gateway`, createGatewayRoutes(container));
  router.use(`${API_PREFIX}/browser`, createLocalOnlyGuard(false), createBrowserUpdateRoutes());



  return router;
}
