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
