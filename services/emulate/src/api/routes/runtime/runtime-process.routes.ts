/**
 * Runtime process routes — mounted at /runtime.
 */

import { Router } from 'express';
import { runtimeProcessController } from '../../controllers/runtime-process.controller';
import { listInstalledApps } from '../../../services/runtime/app-discovery.service';
import { json } from '../../../utils/http-response.util';

export function createRuntimeProcessRoutes(): Router {
  const router = Router();

  router.get('/apps', (_req, res) => json(res, 200, listInstalledApps()));
  router.post('/launch', runtimeProcessController.launch);
  router.post('/terminate', runtimeProcessController.terminate);
  router.get('/health', runtimeProcessController.health);
  router.post('/targets/register', runtimeProcessController.registerTarget);

  return router;
}
