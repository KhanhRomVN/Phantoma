import { Router } from 'express';
import type { AppContainer } from '../../bootstrap/container';
import { config } from '../../config';
import { GatewayService } from '../../services/network/gateway.service';
import { sendSuccess } from '../../utils/http-response.util';
import { asyncHandler } from '../middleware/async-handler.middleware';
import { createLocalOnlyGuard } from '../middleware/local-only.middleware';

/**
 * `/gateway/*` — cổng duy nhất cho client.
 *   GET  /gateway/ports?query=   các cổng TCP đang lắng nghe trên thiết bị
 *   ANY  /gateway/:port/<path>   chuyển tiếp tới 127.0.0.1:<port>/<path>
 */
export function createGatewayRoutes(container: AppContainer): Router {
  const router = Router();
  // ASSUMED: cổng của chính server lấy từ config.port để không tự proxy vào mình
  const gateway = new GatewayService(container.ports, () => config.port);

  router.use(createLocalOnlyGuard(config.gatewayAllowRemote));
  router.get(
    '/ports',
    asyncHandler(async (req, res) => {
      const query = typeof req.query.query === 'string' ? req.query.query : undefined;
      sendSuccess(res, await gateway.listTargets(query));
    }),
  );
  router.get(
    '/services',
    asyncHandler(async (_req, res) => sendSuccess(res, await gateway.services())),
  );
  router.post(
    '/register',
    asyncHandler(async (req, res) => sendSuccess(res, await gateway.register(Number(req.body?.port)))),
  );
  // phải đứng trước '/:port' vì '/s' cũng khớp :port
  router.use(
    '/s/:service',
    asyncHandler(async (req, res) => gateway.forward(await gateway.resolve(req.params.service), req, res)),
  );
  router.use(
    '/:port',
    asyncHandler((req, res) => gateway.forward(Number(req.params.port), req, res)),
  );
  return router;
}