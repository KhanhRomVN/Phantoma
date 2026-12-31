import { ipcService } from '@renderer/services/ipc.service';
export type ServiceName = 'gateway' | 'code' | 'emulate' | 'kitsu' | 'profile' | 'proxy' | 'recon' | 'aiweb2api';

const TTL_MS = 5000;
const cache = new Map<ServiceName, { url: Promise<string>; at: number }>();

export function resolveServiceBaseUrl(name: ServiceName): Promise<string> {
  const hit = cache.get(name);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.url;
  const url = ipcService.runtime.startService(name);
  cache.set(name, { url, at: Date.now() });
  url.catch(() => cache.delete(name));
  return url;
}

export async function fetchServiceUrls(): Promise<Partial<Record<ServiceName, string>> & Record<string, string>> {
  const gateway = await resolveServiceBaseUrl('gateway');
  const res = await fetch(`${gateway}/api/v1/gateway/services`, { signal: AbortSignal.timeout(3000) });
  const body = (await res.json()) as { data: { service: string; port: number }[] };
  const urls: Record<string, string> = { gateway };
  for (const { service, port } of body.data) {
    const name = service === 'aiweb2api' ? service : /^phantoma-(code|emulate|kitsu|profile|proxy|recon)/.exec(service)?.[1];
    if (name) urls[name] = `http://127.0.0.1:${port}`;
  }
  return urls;
}
