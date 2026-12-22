import path from 'path';
import { AppError } from '../../errors/app.error';
import type { ProcessRunnerPort } from '../../ports/process-runner.port';
import type { FsQueryService } from '../fs/fs-query.service';
import type { FsWriteService } from '../fs/fs-write.service';
import { AgentSecurity } from './agent-security';
import { FuzzyMatcher } from './fuzzy-matcher';

const GREP_MAX_FILES = 500;
const GREP_MAX_FILE_SIZE = 1024 * 1024;
const GREP_EXCLUDE = [
  'node_modules', '.git', 'dist', 'build', '.next', '__pycache__', '.venv', 'venv', 'target', 'out', '.idea', '.vscode',
];
const COMMAND_TIMEOUT_MS = 120_000;
const COMMAND_MAX_BUFFER = 10 * 1024 * 1024;

interface BaseInput {
  basePath?: string;
}

interface ListedNode {
  name: string;
  type: 'file' | 'folder';
  size?: number;
  children?: ListedNode[];
}

const clean = (t: string) => t.replace(/^```[a-zA-Z]*$/gm, '').trim();

export class AgentToolService {
  private readonly writeQueues = new Map<string, Promise<unknown>>();

  constructor(
    private readonly fsQuery: FsQueryService,
    private readonly fsWrite: FsWriteService,
    private readonly runner: ProcessRunnerPort,
  ) {}

  private resolve(input: unknown, basePath: string | undefined, field: string, write = false): string {
    if (typeof input !== 'string' || input.trim() === '') throw new AppError(`'${field}' is required`, 400);
    const resolved = path.isAbsolute(input) || !basePath ? input : path.resolve(basePath, input);
    const check = AgentSecurity.validatePath(resolved, write);
    if (!check.safe) throw new AppError(check.reason ?? 'Security validation failed', 403);
    return resolved;
  }

  private serialize<T>(key: string, op: () => Promise<T>): Promise<T> {
    const prev = this.writeQueues.get(key) ?? Promise.resolve();
    const next = prev.catch(() => undefined).then(op);
    this.writeQueues.set(key, next);
    void next.finally(() => {
      if (this.writeQueues.get(key) === next) this.writeQueues.delete(key);
    }).catch(() => undefined);
    return next;
  }

  async readFile(input: BaseInput & { path?: string; startLine?: number; endLine?: number }) {
    const filePath = this.resolve(input.path, input.basePath, 'path');
    // ASSUMED: agent gửi start/end dạng 1-based inclusive; fs port dùng 0-based inclusive
    const start = input.startLine !== undefined ? Math.max(0, Number(input.startLine) - 1) : undefined;
    const end = input.endLine !== undefined ? Math.max(0, Number(input.endLine) - 1) : undefined;
    const content =
      start !== undefined
        ? await this.fsQuery.readLines(filePath, start, end, false)
        : await this.fsQuery.readFile(filePath, false);
    return { path: filePath, content };
  }

  async writeFile(input: BaseInput & { path?: string; content?: string; allowSensitive?: boolean }) {
    const filePath = this.resolve(input.path, input.basePath, 'path', true);
    await this.serialize(filePath, () =>
      this.fsWrite.writeFile(filePath, input.content ?? '', input.allowSensitive === true),
    );
    return { path: filePath, success: true };
  }

  async replaceInFile(
    input: BaseInput & { path?: string; oldStr?: string; newStr?: string; diff?: string; allowSensitive?: boolean },
  ) {
    const filePath = this.resolve(input.path, input.basePath, 'path', true);
    let search: string;
    let replace: string;
    if (input.oldStr !== undefined && input.newStr !== undefined) {
      search = clean(input.oldStr);
      replace = clean(input.newStr);
    } else if (input.diff) {
      const m = input.diff.match(/<<<<<<< SEARCH\s*\n([\s\S]*?)\s*=======\s*\n([\s\S]*?)(?:>>>>>>>|>)\s*REPLACE/);
      if (!m) throw new AppError('Invalid diff format', 400);
      search = clean(m[1]);
      replace = clean(m[2]);
    } else {
      throw new AppError('Missing old_str/new_str or diff parameter', 400);
    }

    return this.serialize(filePath, async () => {
      let content: string;
      try {
        content = await this.fsQuery.readFile(filePath, false);
      } catch {
        throw new AppError(`File not found: '${filePath}'`, 404);
      }
      let target = search;
      if (content.indexOf(search) === -1) {
        const fuzzy = FuzzyMatcher.findMatch(content, search);
        if (!fuzzy || fuzzy.score > 0.3) throw new AppError('Search text not found in file', 400);
        target = fuzzy.originalText;
      }
      const next = content.replace(target, () => replace);
      if (next === content) throw new AppError('No change made', 400);
      await this.fsWrite.writeFile(filePath, next, input.allowSensitive === true);
      return { path: filePath, success: true, content: next };
    });
  }

  async listFiles(input: BaseInput & { path?: string; depth?: number | string; recursive?: boolean | string }) {
    const dir = this.resolve(input.path ?? '.', input.basePath, 'path');
    let depth = 1;
    if (input.depth !== undefined && input.depth !== null) {
      depth = String(input.depth).toLowerCase() === 'max' ? 999 : parseInt(String(input.depth), 10) || 1;
    } else if (input.recursive === true || input.recursive === 'true') {
      depth = 20;
    }
    const tree = await this.fsQuery.tree(dir, { depth, exclude: ['node_modules'], hidden: false });
    const toListed = (nodes: any[]): ListedNode[] =>
      nodes.map((n) =>
        n.type === 'folder'
          ? { name: n.name, type: 'folder', children: toListed(n.children ?? []) }
          : { name: n.name, type: 'file', size: n.size },
      );
    return { path: input.path ?? '.', files: toListed(tree) };
  }

  async findFiles(input: BaseInput & { fileName?: string; folderPath?: string }) {
    if (!input.fileName) throw new AppError('No file name provided', 400);
    const root = this.resolve(input.folderPath ?? '.', input.basePath, 'folderPath');
    const matches = await this.fsQuery.findFiles(root, input.fileName, { exclude: ['node_modules', '.git'] });
    return { fileName: input.fileName, folderPath: input.folderPath ?? null, matches, totalMatches: matches.length };
  }

  async grep(input: BaseInput & { searchTerm?: string; filePath?: string; folderPath?: string }) {
    if (!input.searchTerm || input.searchTerm.trim() === '') throw new AppError('Missing search term', 400);
    if (!input.filePath && !input.folderPath) throw new AppError('Either file_path or folder_path must be provided', 400);
    if (input.filePath && input.folderPath) throw new AppError('Provide only one of file_path or folder_path, not both', 400);
    const isFolder = !!input.folderPath;
    const target = this.resolve(input.filePath ?? input.folderPath, input.basePath, 'path');
    return this.fsQuery.grep(input.searchTerm, target, isFolder, GREP_MAX_FILES, GREP_MAX_FILE_SIZE, GREP_EXCLUDE);
  }

  async deleteFile(input: BaseInput & { path?: string }) {
    const filePath = this.resolve(input.path, input.basePath, 'file_path', true);
    await this.fsWrite.deleteFile(filePath);
    return { path: filePath, success: true };
  }

  async moveFile(input: BaseInput & { path?: string; targetFolderPath?: string }) {
    const source = this.resolve(input.path, input.basePath, 'file_path', true);
    const targetFolder = this.resolve(input.targetFolderPath, input.basePath, 'target_folder_path', true);
    const destination = path.join(targetFolder, path.basename(source));
    const check = AgentSecurity.validatePath(destination, true);
    if (!check.safe) throw new AppError(check.reason ?? 'Security validation failed', 403);
    await this.fsWrite.rename(source, destination);
    return { path: destination, success: true };
  }

  // ASSUMED: chạy one-shot (chờ tiến trình kết thúc, trả toàn bộ output); streaming PTY dùng terminal gateway sẽ làm sau
  async runCommand(input: BaseInput & { command?: string; cwd?: string; timeoutMs?: number }) {
    const command = input.command;
    const check = AgentSecurity.validateCommand(command ?? '');
    if (!check.safe) throw new AppError(check.reason ?? 'Command rejected', 403);
    const cwd = input.cwd ? this.resolve(input.cwd, input.basePath, 'cwd') : input.basePath;
    if (!cwd) throw new AppError('cwd is required to run a command', 400);
    const [bin, args] =
      process.platform === 'win32' ? ['cmd', ['/c', command as string]] : ['bash', ['-lc', command as string]];
    const result = await this.runner.run(bin, args, {
      cwd,
      maxBuffer: COMMAND_MAX_BUFFER,
      timeoutMs: Number(input.timeoutMs) || COMMAND_TIMEOUT_MS,
    });
    const output = [result.stdout, result.stderr].filter(Boolean).join('\n');
    return {
      commandText: command,
      output,
      error: result.error ? result.error.message : undefined,
      exitCode: result.error?.code ?? 0,
    };
  }
}