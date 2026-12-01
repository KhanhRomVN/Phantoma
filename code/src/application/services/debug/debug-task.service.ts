import path from 'path';
import type { FilePort } from '../../ports/file-access.port';
import type { PathAccessPort } from '../../ports/path-access.port';
import type { DebugProcessPort, DebugTaskRun, DebugTaskSpec } from '../../ports/debug/debug-process.port';
import type { LaunchConfigService } from './launch-config.service';

const DEFAULT_BACKGROUND_READY =
  /watching for file changes|found 0 errors|compiled successfully|build finished/i;
const LOG_FILE_PATTERN = /^phantoma-task-\d+\.log$/;
const TASK_END_NOTICE = '\n *  Terminal will be reused by tasks, press any key to close it.\n\n';

export class DebugTaskService {
  constructor(
    private readonly files: FilePort,
    private readonly config: LaunchConfigService,
    private readonly processes: DebugProcessPort,
    private readonly pathAccess: PathAccessPort,
    private readonly logDirs: string[],
  ) {}

  async resolve(root: string, label: string): Promise<DebugTaskSpec | null> {
    const tasks = await this.config.readTasks(root);
    const raw = tasks.find(
      (t) => t?.label === label || (t?.type === 'npm' && `npm: ${t.script}` === label),
    );
    const task = raw ? (this.config.resolveVariables(raw, root) as any) : null;
    let command: string | null = null;
    if (task?.type === 'npm' && task.script) command = `npm run ${task.script}`;
    else if (task?.command) command = [task.command, ...(task.args ?? [])].map(String).join(' ');
    else if (label.startsWith('npm: ')) command = `npm run ${label.slice(5)}`;
    if (!command) return null;

    let ready: RegExp | null = null;
    if (task?.isBackground) {
      const matcher = Array.isArray(task.problemMatcher) ? task.problemMatcher[0] : task.problemMatcher;
      const pattern = matcher?.background?.endsPattern;
      try {
        ready = typeof pattern === 'string' ? new RegExp(pattern) : DEFAULT_BACKGROUND_READY;
      } catch {
        ready = DEFAULT_BACKGROUND_READY;
      }
    }
    const env: Record<string, string> = {};
    for (const [key, value] of Object.entries(task?.options?.env ?? {})) env[key] = String(value);
    // ASSUMED: command lấy từ tasks.json của project đã đăng ký, chỉ ràng buộc cwd — upgrade path: consent/allowlist cho task
    const cwd = this.pathAccess.safePath(
      typeof task?.options?.cwd === 'string' ? path.resolve(root, task.options.cwd) : root,
      'cwd',
      { withinProject: true },
    );
    return { command, cwd, env, ready };
  }

  async start(
    root: string,
    label: string,
    logFile: string | undefined,
    onOutput: (text: string) => void,
  ): Promise<DebugTaskRun> {
    const spec = await this.resolve(root, label);
    if (!spec) {
      return {
        result: Promise.resolve({
          ok: false,
          error: `Task "${label}" not found (.vscode/tasks.json / package.json)`,
        }),
        cancel: () => undefined,
      };
    }
    const log = this.createLog(logFile);
    log(`> Executing task: ${spec.command}\n\n`);
    const run = this.processes.runTask(spec, (text) => {
      log(text);
      onOutput(text);
    });
    return {
      cancel: run.cancel,
      result: run.result.finally(() => log(TASK_END_NOTICE)),
    };
  }

  private createLog(logFile: string | undefined): (text: string) => void {
    if (!logFile) return () => undefined;
    const resolved = path.resolve(logFile);
    const allowed =
      LOG_FILE_PATTERN.test(path.basename(resolved)) &&
      this.logDirs.some((dir) => path.resolve(dir) === path.dirname(resolved));
    if (!allowed) return () => undefined;
    let chain: Promise<void> = Promise.resolve();
    return (text) => {
      chain = chain.then(() => this.files.appendText(resolved, text)).catch(() => undefined);
    };
  }
}