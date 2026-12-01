import express, { Router } from 'express';
import { DesignController } from '../controllers/design.controller';
import { handle } from '../middleware/async-handler.middleware';

export function registerDesignRoutes(c: DesignController): Router {
  const router = express.Router();

  router.get('/design', handle(c.list));
  router.post('/design', handle(c.create));
  router.put('/design/:designId', handle(c.update));
  router.delete('/design/:designId', handle(c.remove));
  router.get('/design/:designId/files', handle(c.listFiles));
  router.get('/design/:designId/files/:fileName', handle(c.readFile));
  router.put('/design/:designId/files/:fileName', handle(c.writeFile));
  router.get('/design/:designId/render', handle(c.render));

  return router;
}