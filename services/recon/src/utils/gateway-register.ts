import fs from 'fs';
import os from 'os';
import path from 'path';

const DISCOVERY_FILE = path.join(os.homedir(), '.phantoma', 'gateway.json');

function gatewayUrl(): string | null {
  if (process.env.GATEWAY_URL) return process.env.GATEWAY_URL;
  try {
    return JSON.parse(fs.readFileSync(DISCOVERY_FILE, 'utf8')).url ?? null;
  } catch {
    return null;
  }
}

export async function isAlreadyRunning(service: string): Promise<boolean> {
  const url = gatewayUrl();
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
    const url = gatewayUrl();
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