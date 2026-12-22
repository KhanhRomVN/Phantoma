import { Router } from 'express';
import type { AppContainer } from '../../bootstrap/container';
import { config } from '../../config';
import { createNetworkHubController } from '../controllers/network-hub.controller';
import { createLocalOnlyGuard } from '../middleware/local-only.middleware';

/** `/network/*` — Tailscale, ZeroTier. Mặc định chỉ loopback (SYSTEM_ALLOW_REMOTE). */
export function createNetworkHubRoutes(container: AppContainer): Router {
  const router = Router();
  const ctrl = createNetworkHubController(container);
  router.use(createLocalOnlyGuard(config.system.allowRemote));
  router.get('/tailscale', ctrl.tailscale);
  router.post('/zerotier', ctrl.zerotier);
  return router;
}