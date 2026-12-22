import { Router } from 'express';
import type { SettingsService } from '../../application/services/settings/settings.service';
import { ok } from '../http/envelope';
import { asyncHandler } from '../middleware/async-handler.middleware';

export function settingsRoutes(settings: SettingsService): Router {
  const router = Router();
  router.get('/settings', asyncHandler(async (_req, res) => ok(res, await settings.get())));
  router.patch('/settings', asyncHandler(async (req, res) => ok(res, await settings.update(req.body))));
  return router;
}