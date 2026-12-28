import path from 'path';
import type { FilePort } from '../../ports/file-access.port';
import type { PathAccessPort } from '../../ports/path-access.port';
import { createLogger } from '../../../utils/logger.util';

const logger = createLogger('Debug');

export interface DebugRuntimeInfo {
  platformKey: 'windows' | 'osx' | 'linux';
  homeDir: string;
  getEnv(name: string): string | undefined;
}

export interface LaunchConfigResult {
  ok: boolean;
  exists: boolean;
  configurations: Record<string, unknown>[];
  version?: string;
  error?: string;
}

const LAUNCH_TEMPLATE =
  JSON.stringify(
    {
      version: '0.2.0',
      configurations: [
        {
          name: 'Launch Program',
          type: 'node',
          request: 'launch',
          program: '${workspaceFolder}/index.js',
          cwd: '${workspaceFolder}',
        },
      ],
    },
    null,
    2,
  ) + '\n';

export function stripJsonc(text: string): string {
  let out = '';
  let i = 0;
  let inString = false;
  while (i < text.length) {
    const c = text[i];
    const next = text[i + 1];
    if (inString) {
      out += c;
      if (c === '\\') {
        out += next ?? '';
        i += 2;
        continue;
      }
      if (c === '"') inString = false;
      i++;
      continue;
    }
    if (c === '"') {
      inString = true;
      out += c;
      i++;
      continue;
    }
    if (c === '/' && next === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && next === '*') {
      i += 2;
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    out += c;
    i++;
  }
  return out.replace(/,(\s*[}\]])/g, '$1');
}

export class LaunchConfigService {
  constructor(
    private readonly files: FilePort,
    private readonly pathAccess: PathAccessPort,
    private readonly runtime: DebugRuntimeInfo,
  ) {}

  resolveRoot(raw: unknown): string {
    return this.pathAccess.safePath(raw, 'projectPath', { withinProject: true });
  }

  resolveVariables(value: unknown, root: string): unknown {
    if (typeof value === 'string') {
      return value.replace(/\$\{([^}]+)\}/g, (match, expr: string) => {
        if (expr === 'workspaceFolder') return root;
        if (expr === 'workspaceFolderBasename') return path.basename(root);
        if (expr === 'userHome') return this.runtime.homeDir;
        if (expr === 'pathSeparator' || expr === '/') return path.sep;
        if (expr.startsWith('env:')) return this.runtime.getEnv(expr.slice(4)) ?? '';
        return match;
      });
    }
    if (Array.isArray(value)) return value.map((item) => this.resolveVariables(item, root));
    if (value && typeof value === 'object') {
      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, this.resolveVariables(item, root)]),
      );
    }
    return value;
  }

  async read(rawRoot: unknown): Promise<LaunchConfigResult> {
    const root = this.resolveRoot(rawRoot);
    const file = path.join(root, '.vscode', 'launch.json');
    if (!(await this.files.exists(file))) return { ok: true, exists: false, configurations: [] };
    try {
      const parsed = JSON.parse(stripJsonc(await this.files.readText(file)));
      const list: any[] = Array.isArray(parsed?.configurations) ? parsed.configurations : [];
      const configurations = list
        .filter((c) => c && typeof c === 'object' && typeof c.name === 'string')
        .map((c) => {
          const { windows: _w, linux: _l, osx: _o, ...rest } = c;
          const override = c[this.runtime.platformKey];
          const merged = { ...rest, ...(override && typeof override === 'object' ? override : {}) };
          return this.resolveVariables(merged, root) as Record<string, unknown>;
        });
      const version = typeof parsed?.version === 'string' ? parsed.version : undefined;
      return { ok: true, exists: true, configurations, version };
    } catch (err) {
      return {
        ok: false,
        exists: true,
        configurations: [],
        error: `launch.json: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }

  async create(rawRoot: unknown): Promise<{ ok: boolean; path?: string; error?: string }> {
    const root = this.resolveRoot(rawRoot);
    const file = this.pathAccess.safePath(path.join(root, '.vscode', 'launch.json'), 'path', {
      write: true,
      withinProject: true,
    });
    try {
      if (!(await this.files.exists(file))) {
        await this.files.mkdirp(path.dirname(file));
        await this.files.writeFile(file, LAUNCH_TEMPLATE);
      }
      return { ok: true, path: file };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  async readTasks(root: string): Promise<any[]> {
    const file = path.join(root, '.vscode', 'tasks.json');
    try {
      if (!(await this.files.exists(file))) return [];
      const parsed = JSON.parse(stripJsonc(await this.files.readText(file)));
      return Array.isArray(parsed?.tasks) ? parsed.tasks : [];
    } catch (err) {
      logger.warn(`Cannot parse tasks.json: ${err instanceof Error ? err.message : String(err)}`);
      return [];
    }
  }
}