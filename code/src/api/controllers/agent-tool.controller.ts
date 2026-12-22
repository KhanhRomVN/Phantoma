import { Request, Response } from 'express';
import { AgentToolService } from '../../application/services/agent-tools/agent-tool.service';
import { json } from '../http/envelope';

export class AgentToolController {
  constructor(private readonly tools: AgentToolService) {}

  readFile = async (req: Request, res: Response): Promise<void> => {
    const b = req.body ?? {};
    json(res, 200, await this.tools.readFile({ basePath: b.basePath, path: b.path, startLine: b.start_line, endLine: b.end_line }));
  };

  writeFile = async (req: Request, res: Response): Promise<void> => {
    const b = req.body ?? {};
    json(res, 200, await this.tools.writeFile({ basePath: b.basePath, path: b.path, content: b.content, allowSensitive: b.allowSensitive === true }));
  };

  replaceInFile = async (req: Request, res: Response): Promise<void> => {
    const b = req.body ?? {};
    json(
      res,
      200,
      await this.tools.replaceInFile({
        basePath: b.basePath,
        path: b.path,
        oldStr: b.old_str,
        newStr: b.new_str,
        diff: b.diff,
        allowSensitive: b.allowSensitive === true,
      }),
    );
  };

  listFiles = async (req: Request, res: Response): Promise<void> => {
    const b = req.body ?? {};
    json(res, 200, await this.tools.listFiles({ basePath: b.basePath, path: b.path, depth: b.depth, recursive: b.recursive }));
  };

  findFiles = async (req: Request, res: Response): Promise<void> => {
    const b = req.body ?? {};
    json(res, 200, await this.tools.findFiles({ basePath: b.basePath, fileName: b.file_name, folderPath: b.folder_path }));
  };

  grep = async (req: Request, res: Response): Promise<void> => {
    const b = req.body ?? {};
    json(res, 200, await this.tools.grep({ basePath: b.basePath, searchTerm: b.search_term, filePath: b.file_path, folderPath: b.folder_path }));
  };

  deleteFile = async (req: Request, res: Response): Promise<void> => {
    const b = req.body ?? {};
    json(res, 200, await this.tools.deleteFile({ basePath: b.basePath, path: b.file_path }));
  };

  moveFile = async (req: Request, res: Response): Promise<void> => {
    const b = req.body ?? {};
    json(res, 200, await this.tools.moveFile({ basePath: b.basePath, path: b.file_path, targetFolderPath: b.target_folder_path }));
  };

  runCommand = async (req: Request, res: Response): Promise<void> => {
    const b = req.body ?? {};
    json(res, 200, await this.tools.runCommand({ basePath: b.basePath, command: b.command, cwd: b.cwd, timeoutMs: b.timeout_ms }));
  };
}