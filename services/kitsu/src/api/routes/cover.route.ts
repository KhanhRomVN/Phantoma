import { Router } from 'express';
import type { CoverStoragePort } from '../../application/ports/filesystem/cover-storage.port';
import type { ProjectService } from '../../application/services/projects/project.service';
import { asObject, requireText } from '../../application/validation/validation';
import { ok } from '../http/envelope';
import { asyncHandler } from '../middleware/async-handler.middleware';

export function coverRoutes(projects: ProjectService, covers: CoverStoragePort): Router {
  const router = Router();
  const route = '/projects/:projectId/cover';
  router.get(
    route,
    asyncHandler(async (req, res) => {
      const cover = await covers.readCover((await projects.get(req.params.projectId)).folder);
      ok(res, { dataUrl: cover && `data:${cover.mimeType};base64,${cover.data.toString('base64')}` });
    }),
  );
  router.patch(
    route,
    asyncHandler(async (req, res) => {
      const sourcePath = requireText(asObject(req.body).path, 'path');
      await covers.importCover(sourcePath, (await projects.get(req.params.projectId)).folder);
      ok(res, null);
    }),
  );
  return router;
}