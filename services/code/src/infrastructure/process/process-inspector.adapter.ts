import os from 'os';
import type {
  ProcessEntry,
  ProcessInspectorPort,
  ProcessSnapshot,
} from '../../application/ports/terminal/process-inspector.port';
import { runProcess } from './process-runner';

const COMMAND_TIMEOUT_MS = 3000;
const COMMAND_MAX_BUFFER = 4 * 1024 * 1024;

const run = async (bin: string, args: string[]): Promise<string> =>
  (await runProcess(bin, args, { timeoutMs: COMMAND_TIMEOUT_MS, maxBuffer: COMMAND_MAX_BUFFER })).stdout;

async function readProcessTable(): Promise<Map<number, ProcessEntry>> {
  const output = await run('ps', ['-axo', 'pid=,ppid=,args=']);
  const table = new Map<number, ProcessEntry>();
  for (const line of output.split('\n')) {
    const match = line.match(/^\s*(\d+)\s+(\d+)\s+(.*)$/);
    if (match) {
      const pid = Number(match[1]);
      table.set(pid, { pid, ppid: Number(match[2]), args: match[3].trim() });
    }
  }
  return table;
}

async function readListeningPorts(): Promise<Map<number, number[]>> {
  const result = new Map<number, number[]>();
  const add = (pid: number, port: number): void => {
    if (!pid || !port) return;
    const ports = result.get(pid) ?? [];
    if (!ports.includes(port)) ports.push(port);
    result.set(pid, ports);
  };

  if (os.platform() === 'linux') {
    const ssOutput = await run('ss', ['-ltnpH']);
    for (const line of ssOutput.split('\n')) {
      const columns = line.trim().split(/\s+/);
      if (columns.length < 5) continue;
      const port = Number(columns[3].slice(columns[3].lastIndexOf(':') + 1));
      for (const match of line.matchAll(/pid=(\d+)/g)) add(Number(match[1]), port);
    }
    return result;
  }

  const lsofOutput = await run('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN', '-Fpn']);
  let currentPid = 0;
  for (const line of lsofOutput.split('\n')) {
    if (line.startsWith('p')) {
      currentPid = Number(line.slice(1));
    } else if (line.startsWith('n')) {
      add(currentPid, Number(line.slice(line.lastIndexOf(':') + 1)));
    }
  }
  return result;
}

export class ProcessInspectorAdapter implements ProcessInspectorPort {
  readonly supported = os.platform() !== 'win32';

  async snapshot(): Promise<ProcessSnapshot> {
    const [table, listeningPorts] = await Promise.all([readProcessTable(), readListeningPorts()]);
    return { table, listeningPorts };
  }

  terminate(pids: number[]): void {
    for (const pid of pids) {
      try {
        process.kill(pid, 'SIGTERM');
      } catch {
        continue;
      }
    }
  }
}