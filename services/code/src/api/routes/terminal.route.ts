import express, { Router } from 'express';
import { TerminalController } from '../controllers/terminal.controller';
import { handle } from '../middleware/async-handler.middleware';

export function registerTerminalRoutes(c: TerminalController): Router {
  const router = express.Router();

  router.post('/terminal/tickets', handle(c.issueTicket));
  router.post('/terminal/sessions', handle(c.create));
  router.delete('/terminal/sessions/:terminalId', handle(c.kill));
  router.post('/terminal/sessions/:terminalId/kill-foreground', handle(c.killForeground));
  router.get('/terminal/history/:panelId', handle(c.loadHistory));
  router.put('/terminal/history/:panelId', handle(c.saveHistory));
  router.delete('/terminal/history/:panelId', handle(c.removeHistory));

  return router;
}