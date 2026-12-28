import { Router } from 'express';
import type { ProjectCollectionService } from '../../application/services/projects/project-collection.service';
import { ok } from '../http/envelope';
import { asyncHandler } from '../middleware/async-handler.middleware';

export function collectionRoutes<T extends { id: string; projectId: string }>(
  name: string,
  service: ProjectCollectionService<T>,
): Router {
  const router = Router();
  const base = `/projects/:projectId/${name}`;
  router.get(base, asyncHandler(async (req, res) => ok(res, await service.list(req.params.projectId))));
  router.post(base, asyncHandler(async (req, res) => ok(res, await service.create(req.params.projectId, req.body))));
  router.patch(
    `${base}/:itemId`,
    asyncHandler(async (req, res) => ok(res, await service.update(req.params.projectId, req.params.itemId, req.body))),
  );
  router.delete(
    `${base}/:itemId`,
    asyncHandler(async (req, res) => ok(res, await service.remove(req.params.projectId, req.params.itemId))),
  );
  return router;
}