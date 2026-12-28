import { spawn } from 'child_process';
import fs from 'fs';
import net from 'net';
import path from 'path';
import type {
  DebugAdapterHandle,
  DebugAdapterPort,
} from '../../application/ports/debug/debug-adapter.port';

const ADAPTER_HOST = '127.0.0.1';
const ADAPTER_START_TIMEOUT_MS = 8000;
const PROBE_INTERVAL_MS = 100;

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, ADAPTER_HOST, () => {
      const { port } = server.address() as net.AddressInfo;
      server.close(() => resolve(port));
    });
  });
}

function waitForPort(port: number, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve) => {
    const attempt = (): void => {
      const probe = net.connect(port, ADAPTER_HOST);
      probe.once('connect', () => {
        probe.destroy();
        resolve(true);
      });
      probe.once('error', () => {
        probe.destroy();
        if (Date.now() > deadline) resolve(false);
        else setTimeout(attempt, PROBE_INTERVAL_MS);
      });
    };
    attempt();
  });
}

export class JsDebugAdapter implements DebugAdapterPort {
  constructor(private readonly baseDirs: string[]) {}

  async start(onOutput: (text: string) => void): Promise<DebugAdapterHandle> {
    const script = this.findDapServer();
    if (!script) {
      throw new Error('js-debug not found at resources/js-debug/js-debug/src/dapDebugServer.js');
    }
    const port = await getFreePort();
    // ELECTRON_RUN_AS_NODE: execPath là binary Electron khi chạy trong Utility Process; no-op khi chạy bằng node thường
    const proc = spawn(process.execPath, [script, String(port), ADAPTER_HOST], {
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const exitListeners: Array<() => void> = [];
    const forward = (chunk: Buffer): void => onOutput(chunk.toString('utf8'));
    proc.stdout?.on('data', forward);
    proc.stderr?.on('data', forward);
    proc.on('exit', () => exitListeners.forEach((listener) => listener()));

    const stop = (): void => {
      try {
        proc.kill();
      } catch {
        return;
      }
    };

    const spawnFailed = new Promise<never>((_resolve, reject) => proc.once('error', reject));
    const started = await Promise.race([waitForPort(port, ADAPTER_START_TIMEOUT_MS), spawnFailed]).catch(
      (err: unknown) => {
        stop();
        throw err;
      },
    );
    if (!started) {
      stop();
      throw new Error('js-debug did not start in time');
    }
    return { port, stop, onExit: (listener) => void exitListeners.push(listener) };
  }

  private findDapServer(): string | null {
    for (const base of this.baseDirs) {
      const file = path.join(base, 'js-debug', 'src', 'dapDebugServer.js');
      if (fs.existsSync(file)) return file;
    }
    return null;
  }
}