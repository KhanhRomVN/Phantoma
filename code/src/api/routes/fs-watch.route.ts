import express, { Router } from 'express';
import { FsWatchController } from '../controllers/fs-watch.controller';
import { handle } from '../middleware/async-handler.middleware';

export function registerFsWatchRoutes(c: FsWatchController): Router {
  const router = express.Router();

  router.get('/fs/events', handle(c.events));

  return router;
}