import express, { Router } from 'express';
import { GitEventsController } from '../controllers/git-events.controller';
import { handle } from '../middleware/async-handler.middleware';

export function registerGitEventsRoutes(c: GitEventsController): Router {
  const router = express.Router();

  router.get('/git/events', handle(c.events));

  return router;
}