import { execFile } from 'child_process';
import { promisify } from 'util';

const run = promisify(execFile);
const CORE_NAME = 'phantoma-core';
let cachedUrl: string | null = null;
let scanWarned = false;

async function listeningPorts(): Promise<string[]> {
  const [command, args, pattern]: [string, string[], RegExp] =
    process.platform === 'win32'
      ? ['netstat', ['-ano', '-p', 'tcp'], /^\s*TCP\s+\S+:(\d+)\s+\S+:0\s/gm]
      : process.platform === 'darwin'
        ? ['lsof', ['-nP', '-iTCP', '-sTCP:LISTEN', '-Fn'], /^n.*:(\d+)$/gm]
        : ['ss', ['-ltnH'], /^\S+\s+\S+\s+\S+\s+\S*:(\d+)\s/gm];
  const { stdout } = await run(command, args);
  return [...new Set([...stdout.matchAll(pattern)].map((match) => match[1]))];
}

async function isCore(url: string): Promise<boolean> {
  try {
    const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(800) });
    const body = (await res.json()) as { data?: { service?: string } };
    return body.data?.service === CORE_NAME;
  } catch {
    return false;
  }
}

async function coreUrl(): Promise<string | null> {
  return process.env.GATEWAY_URL || findCore();
}

export async function findCore(): Promise<string | null> {
  if (cachedUrl && (await isCore(cachedUrl))) return cachedUrl;
  try {
    const urls = (await listeningPorts()).map((port) => `http://127.0.0.1:${port}`);
    const hits = await Promise.all(urls.map(isCore));
    cachedUrl = urls[hits.indexOf(true)] ?? null;
  } catch (error) {
    if (!scanWarned) console.warn('[GatewayRegister] port scan failed', error);
    scanWarned = true;
    cachedUrl = null;
  }
  return cachedUrl;
}

export async function isAlreadyRunning(service: string): Promise<boolean> {
  const url = await coreUrl();
  if (!url) return false;
  try {
    const res = await fetch(`${url}/api/v1/gateway/services`, { signal: AbortSignal.timeout(3000) });
    const body = (await res.json()) as { data: { service: string }[] };
    return body.data.some((s) => s.service === service);
  } catch {
    return false;
  }
}

export function registerToGateway(port: number, intervalMs = 5000): void {
  const register = async (): Promise<void> => {
    const url = await coreUrl();
    if (!url) return;
    try {
      await fetch(`${url}/api/v1/gateway/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ port }),
      });
    } catch {
      // gateway chưa sẵn sàng, thử lại ở chu kỳ sau
    }
  };
  void register();
  setInterval(() => void register(), intervalMs).unref();
}