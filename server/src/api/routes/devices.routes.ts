import { Router } from 'express';
import type { AppContainer } from '../../bootstrap/container';
import { createDevicesController } from '../controllers/devices.controller';

export function createDevicesRoutes(container: AppContainer): Router {
  const router = Router();
  const c = createDevicesController(container);
  router.get('/', c.list);
  router.put('/', c.replace);
  return router;
}