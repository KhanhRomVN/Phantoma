import fs from 'fs';
import chokidar from 'chokidar';
import express, { Router } from 'express';
import { FsWatchController } from '../controllers/fs-watch.controller';
import { openSse } from '../http/sse';
import { handle } from '../middleware/async-handler.middleware';

export function registerFsWatchRoutes(c: FsWatchController): Router {
  const router = express.Router();

  router.get('/fs/events', handle(c.events));
  router.get('/fs/watch-file', (req, res) => {
    const paths = ([] as unknown[]).concat(req.query.path ?? []).map(String);
    const sse = openSse(res, { heartbeatMs: 15000, dropOnBackpressure: true });
    const watcher = chokidar.watch(paths, { ignoreInitial: true, atomic: true });
    watcher.on('change', (filePath) => {
      fs.stat(filePath, (error, stats) => {
        if (!error) sse.send('file-changed', { filePath, mtime: stats.mtimeMs });
      });
    });
    watcher.on('error', (error) => console.error('[FsWatchFile] watch failed', paths.length, error));
    req.on('close', () => void watcher.close());
  });

  return router;
}