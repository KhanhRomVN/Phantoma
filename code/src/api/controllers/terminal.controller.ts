import { Request, Response } from 'express';
import type { TerminalHistoryService } from '../../application/services/terminal/terminal-history.service';
import type { TerminalSessionService } from '../../application/services/terminal/terminal-session.service';
import type { TerminalTicketService } from '../../application/services/terminal/terminal-ticket.service';
import { json } from '../http/envelope';

export class TerminalController {
  constructor(
    private readonly sessions: TerminalSessionService,
    private readonly history: TerminalHistoryService,
    private readonly tickets: TerminalTicketService,
  ) {}

  issueTicket = async (req: Request, res: Response): Promise<void> => {
    json(res, 200, this.tickets.issue(req.body?.clientId));
  };

  create = async (req: Request, res: Response): Promise<void> => {
    json(
      res,
      200,
      await this.sessions.create({
        clientId: req.body?.clientId,
        cwd: req.body?.cwd,
        panelId: req.body?.panelId,
        sessionId: req.body?.sessionId,
        terminalId: req.body?.terminalId,
        cols: req.body?.cols,
        rows: req.body?.rows,
      }),
    );
  };

  kill = async (req: Request, res: Response): Promise<void> => {
    await this.sessions.kill(req.query.clientId, req.params.terminalId);
    json(res, 200, { success: true });
  };

  killForeground = async (req: Request, res: Response): Promise<void> => {
    json(res, 200, await this.sessions.killForeground(req.body?.clientId, req.params.terminalId));
  };

  loadHistory = async (req: Request, res: Response): Promise<void> => {
    json(res, 200, await this.history.load(req.params.panelId));
  };

  saveHistory = async (req: Request, res: Response): Promise<void> => {
    await this.history.save(req.params.panelId, req.body?.data);
    json(res, 200, { success: true });
  };

  removeHistory = async (req: Request, res: Response): Promise<void> => {
    await this.history.remove(req.params.panelId);
    json(res, 200, { success: true });
  };
}