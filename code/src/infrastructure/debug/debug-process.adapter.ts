import { spawn, type ChildProcess } from 'child_process';
import type {
  DebugProcessPort,
  DebugProcessResult,
  DebugTaskRun,
  DebugTaskSpec,
} from '../../application/ports/debug/debug-process.port';

const STRIPPED_PREFIXES = ['ELECTRON_', 'VSCODE_'];
const STRIPPED_KEYS = ['NODE_ENV', 'NODE_OPTIONS'];

function stripEnv(env: NodeJS.ProcessEnv, keys: string[] = STRIPPED_KEYS): NodeJS.ProcessEnv {
  for (const key of Object.keys(env)) {
    if (STRIPPED_PREFIXES.some((prefix) => key.startsWith(prefix)) || keys.includes(key)) delete env[key];
  }
  return env;
}

export class DebugProcessAdapter implements DebugProcessPort {
  private readonly tracked = new Set<ChildProcess>();

  runTask(spec: DebugTaskSpec, onOutput: (text: string) => void): DebugTaskRun {
    let proc: ChildProcess | null = null;
    const result = new Promise<DebugProcessResult>((resolve) => {
      const env = stripEnv({ ...process.env, ...spec.env });
      const child = spawn(spec.command, {
        shell: true,
        cwd: spec.cwd,
        env,
        detached: process.platform !== 'win32',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      proc = child;
      this.track(child);
      let settled = false;
      const finish = (value: DebugProcessResult): void => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      const forward = (chunk: Buffer): void => {
        const text = chunk.toString('utf8');
        onOutput(text);
        if (spec.ready?.test(text)) finish({ ok: true });
      };
      child.stdout?.on('data', forward);
      child.stderr?.on('data', forward);
      child.on('error', (err) => finish({ ok: false, error: err.message }));
      child.on('close', (code) =>
        finish(
          code === 0
            ? { ok: true }
            : { ok: false, error: `Task "${spec.command}" exited with code ${code}` },
        ),
      );
    });
    return { result, cancel: () => proc && this.kill(proc) };
  }

  spawnDetached(
    command: string,
    args: string[],
    cwd: string | undefined,
    overrides: Record<string, string | null>,
  ): Promise<DebugProcessResult> {
    return new Promise((resolve) => {
      const env = stripEnv({ ...process.env });
      for (const [key, value] of Object.entries(overrides)) {
        if (value === null) delete env[key];
        else env[key] = value;
      }
      const child = spawn(command, args, {
        cwd,
        env,
        detached: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      this.track(child);
      child.stdout?.resume();
      child.stderr?.resume();
      child.once('error', (err) => resolve({ ok: false, error: err.message }));
      child.once('spawn', () => {
        child.unref();
        resolve({ ok: true });
      });
    });
  }

  killAll(): void {
    for (const child of this.tracked) this.kill(child);
    this.tracked.clear();
  }

  private track(child: ChildProcess): void {
    this.tracked.add(child);
    child.once('exit', () => this.tracked.delete(child));
  }

  private kill(child: ChildProcess): void {
    try {
      if (child.pid && process.platform !== 'win32') process.kill(-child.pid, 'SIGTERM');
      else child.kill();
    } catch {
      child.kill();
    }
  }
}