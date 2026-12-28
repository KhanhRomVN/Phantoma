import { Router } from 'express';
import type { NotificationRepositoryPort } from '../../application/ports/repositories/notification.repository.port';
import { ok } from '../http/envelope';
import { asyncHandler } from '../middleware/async-handler.middleware';

export function notificationRoutes(notifications: NotificationRepositoryPort): Router {
  const router = Router();
  router.get('/notifications', asyncHandler(async (_req, res) => ok(res, notifications.list(50))));
  router.patch(
    '/notifications/:id',
    asyncHandler(async (req, res) => {
      notifications.markRead(req.params.id, new Date().toISOString());
      ok(res, null);
    }),
  );
  router.delete(
    '/notifications/:id',
    asyncHandler(async (req, res) => {
      notifications.dismiss(req.params.id);
      ok(res, null);
    }),
  );
  return router;
}