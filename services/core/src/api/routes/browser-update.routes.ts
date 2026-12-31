import { Router } from 'express';
import { browserUpdateService } from '../../services/browser/browser-update.service';
import { sendSuccess } from '../../utils/http-response.util';
import { asyncHandler } from '../middleware/async-handler.middleware';

export function createBrowserUpdateRoutes(): Router {
  const router = Router();
  router.get('/updates', asyncHandler(async (_req, res) => sendSuccess(res, await browserUpdateService.status())));
  router.post('/updates/check', asyncHandler(async (_req, res) => sendSuccess(res, await browserUpdateService.status(true))));
  router.post(
    '/updates/:id/install',
    asyncHandler(async (req, res) => {
      const version = typeof req.body?.version === 'string' ? req.body.version : undefined;
      sendSuccess(res, await browserUpdateService.install(String(req.params.id), version), 202);
    }),
  );
  return router;
}
