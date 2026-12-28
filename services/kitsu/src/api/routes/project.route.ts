import { Router } from 'express';
import type { ProjectService } from '../../application/services/projects/project.service';
import { ok } from '../http/envelope';
import { asyncHandler } from '../middleware/async-handler.middleware';

export function projectRoutes(projects: ProjectService): Router {
  const router = Router();
  router.get('/projects', asyncHandler(async (_req, res) => ok(res, await projects.list())));
  router.post('/projects', asyncHandler(async (req, res) => ok(res, await projects.create(req.body))));
  router.get('/projects/:projectId', asyncHandler(async (req, res) => ok(res, await projects.get(req.params.projectId))));
  router.patch(
    '/projects/:projectId',
    asyncHandler(async (req, res) => ok(res, await projects.update(req.params.projectId, req.body))),
  );
  router.delete('/projects/:projectId', asyncHandler(async (req, res) => ok(res, await projects.remove(req.params.projectId))));
  return router;
}