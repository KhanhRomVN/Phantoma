import { Router } from 'express';
import type { CoverStoragePort } from '../../application/ports/filesystem/cover-storage.port';
import type { ProjectService } from '../../application/services/projects/project.service';
import { asObject, requireText } from '../../application/validation/validation';
import { ok } from '../http/envelope';
import { AppError } from '../../application/errors/app.error';
import type { VolumeCoverStoragePort } from '../../application/ports/filesystem/volume-cover-storage.port';
import { asyncHandler } from '../middleware/async-handler.middleware';

export function coverRoutes(projects: ProjectService, covers: CoverStoragePort & VolumeCoverStoragePort): Router {
  const router = Router();
  const folderOf = async (projectId: string) => (await projects.get(projectId)).folder;
  const volumeOf = (value: unknown) => {
    const volume = Number(value);
    if (!Number.isFinite(volume) || volume < 0) throw new AppError('volume is invalid');
    return volume;
  };
  router.get(
    '/projects/:projectId/covers',
    asyncHandler(async (req, res) => ok(res, await covers.listCovers(await folderOf(req.params.projectId)))),
  );
  router.patch(
    '/projects/:projectId/covers',
    asyncHandler(async (req, res) => {
      const body = asObject(req.body);
      const sourcePath = requireText(body.path, 'path');
      await covers.importVolumeCover(sourcePath, await folderOf(req.params.projectId), volumeOf(body.volume));
      ok(res, null);
    }),
  );
  router.patch(
    '/projects/:projectId/covers/:volume/primary',
    asyncHandler(async (req, res) => {
      await covers.setPrimaryCover(await folderOf(req.params.projectId), volumeOf(req.params.volume));
      ok(res, null);
    }),
  );
  router.delete(
    '/projects/:projectId/covers/:volume',
    asyncHandler(async (req, res) => {
      await covers.removeVolumeCover(await folderOf(req.params.projectId), volumeOf(req.params.volume));
      ok(res, null);
    }),
  );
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