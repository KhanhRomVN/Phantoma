import { Router } from 'express';
import type { InboxService } from '../../application/services/sources/inbox.service';
import { ok } from '../http/envelope';
import { asyncHandler } from '../middleware/async-handler.middleware';

export function inboxRoutes(inbox: InboxService): Router {
  const router = Router();
  router.get('/projects/:projectId/inbox', asyncHandler(async (req, res) => ok(res, await inbox.list(req.params.projectId))));
  router.get(
    '/projects/:projectId/inbox/status',
    asyncHandler(async (req, res) => ok(res, await inbox.watchStatus(req.params.projectId))),
  );
  router.post(
    '/projects/:projectId/inbox/import',
    asyncHandler(async (req, res) => ok(res, await inbox.importRaw(req.params.projectId, req.body))),
  );
  return router;
}