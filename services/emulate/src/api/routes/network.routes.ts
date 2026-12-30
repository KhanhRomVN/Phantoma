/**
 * Network routes — mounted at /network.
 */

import { Router } from 'express';
import { networkController } from '../controllers/network.controller';

export function createNetworkRoutes(): Router {
  const router = Router();

  router.get('/requests', networkController.list);
  router.get('/requests/:id', networkController.detail);
  router.delete('/requests', networkController.clear);

  router.get('/websockets', networkController.webSockets);
  router.post('/send', networkController.send);

  return router;
}