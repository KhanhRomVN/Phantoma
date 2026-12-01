import { Request, Response } from 'express';
import type { DesignCompilerService } from '../../application/services/design/design-compiler.service';
import type { DesignService } from '../../application/services/design/design.service';
import { json } from '../http/envelope';

export class DesignController {
  constructor(
    private readonly designs: DesignService,
    private readonly compiler: DesignCompilerService,
  ) {}

  list = async (req: Request, res: Response): Promise<void> => {
    json(res, 200, await this.designs.list(req.query.projectPath));
  };

  create = async (req: Request, res: Response): Promise<void> => {
    json(res, 200, await this.designs.create(req.body?.projectPath, req.body?.input));
  };

  update = async (req: Request, res: Response): Promise<void> => {
    json(res, 200, await this.designs.update(req.body?.projectPath, req.params.designId, req.body?.updates));
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    await this.designs.remove(req.query.projectPath, req.params.designId);
    json(res, 200, { deleted: true });
  };

  listFiles = async (req: Request, res: Response): Promise<void> => {
    json(res, 200, await this.designs.listFiles(req.query.projectPath, req.params.designId));
  };

  readFile = async (req: Request, res: Response): Promise<void> => {
    json(res, 200, await this.designs.readFile(req.query.projectPath, req.params.designId, req.params.fileName));
  };

  writeFile = async (req: Request, res: Response): Promise<void> => {
    json(
      res,
      200,
      await this.designs.writeFile(
        req.body?.projectPath,
        req.params.designId,
        req.params.fileName,
        req.body?.content,
      ),
    );
  };

  render = async (req: Request, res: Response): Promise<void> => {
    const html = await this.compiler.render(req.query.projectPath, req.params.designId, req.query.page);
    res.status(200).type('html').set('Cache-Control', 'no-store').send(html);
  };
}