import express, { Router } from 'express';
import { AgentToolController } from '../controllers/agent-tool.controller';
import { handle } from '../middleware/async-handler.middleware';

// Router riêng cho các remote app (Antoma...) gọi tool agent: /api/v1/agent-tools/*
export function registerAgentToolRoutes(c: AgentToolController): Router {
  const router = express.Router();

  router.post('/agent-tools/read-file', handle(c.readFile));
  router.post('/agent-tools/write-file', handle(c.writeFile));
  router.post('/agent-tools/replace-in-file', handle(c.replaceInFile));
  router.post('/agent-tools/list-files', handle(c.listFiles));
  router.post('/agent-tools/find-files', handle(c.findFiles));
  router.post('/agent-tools/grep', handle(c.grep));
  router.post('/agent-tools/delete-file', handle(c.deleteFile));
  router.post('/agent-tools/move-file', handle(c.moveFile));
  router.post('/agent-tools/run-command', handle(c.runCommand));

  return router;
}