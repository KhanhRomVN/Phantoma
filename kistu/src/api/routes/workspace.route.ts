import { Router } from 'express';
import type { ImageReaderPort } from '../../application/ports/filesystem/image-reader.port';
import type { PromptService } from '../../application/services/prompts/prompt.service';
import type { PageService } from '../../application/services/workspace/page.service';
import { ok } from '../http/envelope';
import { asyncHandler } from '../middleware/async-handler.middleware';

export function workspaceRoutes(prompts: PromptService, pages: PageService, images: ImageReaderPort): Router {
  const router = Router();
  const base = '/projects/:projectId/chapters/:chapterId/pages';
  router.get('/projects/:projectId/prompts', asyncHandler(async (req, res) => ok(res, await prompts.get(req.params.projectId))));
  router.patch(
    '/projects/:projectId/prompts',
    asyncHandler(async (req, res) => ok(res, await prompts.save(req.params.projectId, req.body))),
  );
  router.get(
    '/projects/:projectId/prompts/preview',
    asyncHandler(async (req, res) => ok(res, await prompts.preview(req.params.projectId))),
  );
  router.get(base, asyncHandler(async (req, res) => ok(res, await pages.list(req.params.projectId, req.params.chapterId))));
  router.post(
    `${base}/import`,
    asyncHandler(async (req, res) => ok(res, await pages.importRaw(req.params.projectId, req.params.chapterId))),
  );
  router.get(
    `${base}/:pageId/image`,
    asyncHandler(async (req, res) => {
      const file = await pages.rawImagePath(req.params.projectId, req.params.chapterId, req.params.pageId);
      ok(res, { dataUrl: await images.readDataUrl(file) });
    }),
  );
  router.patch(
    `${base}/order`,
    asyncHandler(async (req, res) =>
      ok(res, await pages.reorder(req.params.projectId, req.params.chapterId, req.body)),
    ),
  );
  router.patch(
    `${base}/:pageId`,
    asyncHandler(async (req, res) =>
      ok(res, await pages.update(req.params.projectId, req.params.chapterId, req.params.pageId, req.body)),
    ),
  );
  return router;
}