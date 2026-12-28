import { Router } from 'express';
import type { ChapterService } from '../../application/services/chapters/chapter.service';
import type { JobService } from '../../application/services/pipeline/job.service';
import { ok } from '../http/envelope';
import { asyncHandler } from '../middleware/async-handler.middleware';

export function jobRoutes(jobs: JobService, chapters: ChapterService): Router {
  const router = Router();
  router.get('/stages', (_req, res) => ok(res, jobs.stages()));
  router.get('/projects/:projectId/jobs', asyncHandler(async (req, res) => ok(res, jobs.list(req.params.projectId))));
  router.post(
    '/projects/:projectId/chapters/:chapterId/stages/:stage/run',
    asyncHandler(async (req, res) => ok(res, await jobs.run(req.params.projectId, req.params.chapterId, req.params.stage))),
  );
  router.post(
    '/projects/:projectId/chapters/:chapterId/stages/:stage/skip',
    asyncHandler(async (req, res) =>
      ok(res, await chapters.skipStage(req.params.projectId, req.params.chapterId, req.params.stage)),
    ),
  );
  router.post('/jobs/:jobId/cancel', asyncHandler(async (req, res) => ok(res, jobs.cancel(req.params.jobId))));
  return router;
}