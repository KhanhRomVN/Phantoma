import express, { Router } from 'express';
import { DebugController } from '../controllers/debug.controller';
import { handle } from '../middleware/async-handler.middleware';

export function registerDebugRoutes(c: DebugController): Router {
  const router = express.Router();

  router.post('/debug/tickets', handle(c.issueTicket));
  router.get('/debug/launch', handle(c.readLaunch));
  router.post('/debug/launch', handle(c.createLaunch));
  router.post('/debug/tasks/run', handle(c.runTask));
  router.post('/debug/adapter', handle(c.launchAdapter));
  router.post('/debug/adapter/stop', handle(c.stopAdapter));
  router.post('/debug/sessions/:sessionId', handle(c.connect));
  router.delete('/debug/sessions/:sessionId', handle(c.stop));
  router.post('/debug/spawn', handle(c.spawn));

  return router;
}