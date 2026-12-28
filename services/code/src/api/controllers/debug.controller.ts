import { Request, Response } from 'express';
import type { DebugSessionService } from '../../application/services/debug/debug-session.service';
import type { LaunchConfigService } from '../../application/services/debug/launch-config.service';
import type { TerminalTicketService } from '../../application/services/terminal/terminal-ticket.service';
import { json } from '../http/envelope';

export class DebugController {
  constructor(
    private readonly sessions: DebugSessionService,
    private readonly config: LaunchConfigService,
    private readonly tickets: TerminalTicketService,
  ) {}

  issueTicket = async (req: Request, res: Response): Promise<void> => {
    json(res, 200, this.tickets.issue(req.body?.clientId));
  };

  readLaunch = async (req: Request, res: Response): Promise<void> => {
    json(res, 200, await this.config.read(req.query.root));
  };

  createLaunch = async (req: Request, res: Response): Promise<void> => {
    json(res, 200, await this.config.create(req.body?.projectPath));
  };

  runTask = async (req: Request, res: Response): Promise<void> => {
    json(
      res,
      200,
      await this.sessions.runTask(
        req.body?.clientId,
        req.body?.projectPath,
        req.body?.label,
        req.body?.logFile,
      ),
    );
  };

  launchAdapter = async (req: Request, res: Response): Promise<void> => {
    json(res, 200, await this.sessions.launchAdapter(req.body?.clientId));
  };

  stopAdapter = async (req: Request, res: Response): Promise<void> => {
    this.sessions.stopAdapter(req.body?.clientId);
    json(res, 200, { success: true });
  };

  connect = async (req: Request, res: Response): Promise<void> => {
    json(res, 200, await this.sessions.connect(req.body?.clientId, req.params.sessionId));
  };

  stop = async (req: Request, res: Response): Promise<void> => {
    this.sessions.stop(req.query.clientId, req.params.sessionId);
    json(res, 200, { success: true });
  };

  spawn = async (req: Request, res: Response): Promise<void> => {
    json(
      res,
      200,
      await this.sessions.spawn(req.body?.clientId, {
        command: req.body?.command,
        args: req.body?.args,
        cwd: req.body?.cwd,
        env: req.body?.env,
      }),
    );
  };
}