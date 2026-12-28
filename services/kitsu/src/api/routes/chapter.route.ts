import { Router } from 'express';
import type { ChapterService } from '../../application/services/chapters/chapter.service';
import { ok } from '../http/envelope';
import { asyncHandler } from '../middleware/async-handler.middleware';

export function chapterRoutes(chapters: ChapterService): Router {
  const router = Router();
  const base = '/projects/:projectId/chapters';
  router.get(base, asyncHandler(async (req, res) => ok(res, await chapters.list(req.params.projectId))));
  router.post(base, asyncHandler(async (req, res) => ok(res, await chapters.create(req.params.projectId, req.body))));
  router.patch(
    `${base}/:chapterId`,
    asyncHandler(async (req, res) => ok(res, await chapters.update(req.params.projectId, req.params.chapterId, req.body))),
  );
  router.delete(
    `${base}/:chapterId`,
    asyncHandler(async (req, res) => ok(res, await chapters.remove(req.params.projectId, req.params.chapterId))),
  );
  return router;
}