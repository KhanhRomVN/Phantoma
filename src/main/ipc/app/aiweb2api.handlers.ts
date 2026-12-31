import { execFile } from 'child_process';
import { ipcMain } from 'electron';
import { promisify } from 'util';

const run = promisify(execFile);
const RELEASES = 'https://github.com/KhanhRomVN/AIWeb2API/releases';

type AIWeb2APIInstance = { port: number; pid: number; version: string | null };

let latest: string | null = null;

async function listeningPorts(): Promise<{ port: number; pid: number }[]> {
  const found = new Map<number, number>();
  if (process.platform === 'win32') {
    const { stdout } = await run('netstat', ['-ano', '-p', 'tcp']);
    for (const match of stdout.matchAll(/^\s*TCP\s+\S+:(\d+)\s+\S+:0\s+\S+\s+(\d+)/gm)) {
      found.set(Number(match[1]), Number(match[2]));
    }
  } else if (process.platform === 'darwin') {
    const { stdout } = await run('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN', '-Fpn']);
    let pid = 0;
    for (const line of stdout.split('\n')) {
      if (line.startsWith('p')) pid = Number(line.slice(1));
      const port = /^n.*:(\d+)$/.exec(line)?.[1];
      if (port) found.set(Number(port), pid);
    }
  } else {
    const { stdout } = await run('ss', ['-ltnpH']);
    for (const line of stdout.split('\n')) {
      const port = /:(\d+)$/.exec(line.trim().split(/\s+/)[3] ?? '')?.[1];
      const pid = /pid=(\d+)/.exec(line)?.[1];
      if (port && pid) found.set(Number(port), Number(pid));
    }
  }
  return [...found].map(([port, pid]) => ({ port, pid }));
}

async function health(port: number, route: string): Promise<any> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}${route}`, {
      signal: AbortSignal.timeout(800),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

async function findAIWeb2API(): Promise<AIWeb2APIInstance | null> {
  const probes = (await listeningPorts()).map(async ({ port, pid }) => {
    if ((await health(port, '/health'))?.service !== 'aiweb2api') return null;
    const version: string | null = (await health(port, '/v1/health'))?.version ?? null;
    return { port, pid, version };
  });
  return (await Promise.all(probes)).find((instance) => instance !== null) ?? null;
}

async function killAIWeb2API(): Promise<void> {
  const running = await findAIWeb2API();
  if (!running) return;
  process.kill(running.pid);
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    if ((await findAIWeb2API())?.pid !== running.pid) return;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`AIWeb2API (pid ${running.pid}) did not stop`);
}

async function fetchLatest(): Promise<string | null> {
  if (latest) return latest;
  try {
    const res = await fetch(`${RELEASES}/latest`, {
      method: 'HEAD',
      signal: AbortSignal.timeout(5000),
    });
    latest = /\/tag\/(v\d+\.\d+\.\d+)$/.exec(res.url)?.[1] ?? null;
  } catch (error) {
    console.warn('[AIWeb2API] Cannot check latest version', error);
  }
  return latest;
}

async function getState() {
  const running = await findAIWeb2API();
  return { latest: await fetchLatest(), running };
}

export function setupAIWeb2APIHandlers(): void {
  ipcMain.handle('aiweb2api:status', () => getState());
  ipcMain.handle('aiweb2api:kill', async () => {
    await killAIWeb2API();
    return getState();
  });
}