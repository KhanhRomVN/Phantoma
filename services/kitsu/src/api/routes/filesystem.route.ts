import { readdir, stat } from 'fs/promises';
import path from 'path';
import { Router } from 'express';
import { ok } from '../http/envelope';
import { asyncHandler } from '../middleware/async-handler.middleware';

export function filesystemRoutes(): Router {
  const router = Router();
  router.get(
    '/fs/read-dir',
    asyncHandler(async (req, res) => {
      const dirPath = String(req.query.path ?? '');
      const names = await readdir(dirPath);
      const entries = await Promise.all(
        names.map(async (name) => {
          const isDirectory = await stat(path.join(dirPath, name)).then(
            (stats) => stats.isDirectory(),
            () => false,
          );
          return { name, type: isDirectory ? 'folder' : 'file' };
        }),
      );
      ok(res, entries);
    }),
  );
  return router;
}