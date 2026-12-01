import fs from 'fs';
import os from 'os';
import * as pty from 'node-pty';
import type { PtyPort, PtyProcess, PtySpawnOptions } from '../../application/ports/terminal/pty.port';

function defaultShell(): string {
  if (process.env.SHELL) return process.env.SHELL;
  return os.platform() === 'win32' ? 'powershell.exe' : '/bin/bash';
}

function shellArgs(shell: string): string[] {
  const name = shell.split('/').pop() || shell;
  switch (name) {
    case 'bash':
    case 'zsh':
      return ['-i'];
    case 'powershell.exe':
    case 'pwsh':
    case 'pwsh.exe':
      return ['-NoLogo', '-NoExit'];
    default:
      return [];
  }
}

function shellEnv(shell: string): Record<string, string | undefined> {
  const env: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (!key.startsWith('CODE_')) env[key] = value;
  }
  return { ...env, TERM: 'xterm-256color', COLORTERM: 'truecolor', SHELL: shell };
}

export class NodePtyAdapter implements PtyPort {
  spawn({ cwd, cols, rows }: PtySpawnOptions): PtyProcess {
    const shell = defaultShell();
    const proc = pty.spawn(shell, shellArgs(shell), {
      name: 'xterm-256color',
      cols,
      rows,
      cwd: fs.existsSync(cwd) ? cwd : os.homedir(),
      env: shellEnv(shell),
    });
    return {
      pid: proc.pid,
      shell,
      write: (data) => proc.write(data),
      resize: (c, r) => proc.resize(c, r),
      kill: () => proc.kill(),
      onData: (listener) => {
        proc.onData(listener);
      },
      onExit: (listener) => {
        proc.onExit(({ exitCode, signal }) => listener({ exitCode, signal }));
      },
    };
  }
}