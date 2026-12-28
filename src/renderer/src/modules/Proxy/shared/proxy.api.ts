/**
 * ------------------------------------------------------------------
 * Proxy API
 * ------------------------------------------------------------------
 * Nơi duy nhất gọi API của Proxy server, mỗi hàm là một endpoint.
 * ------------------------------------------------------------------
 */

import { createApiClient } from '@renderer/utils/http-client';
import { resolveServiceBaseUrl } from '@renderer/utils/resolve-service-base-url';
import {
  type Proxy,
  type ProxyDraft,
} from '@renderer/modules/Proxy/shared/types/proxy-domain.types';
import { type ProxyInput } from '@renderer/modules/Proxy/features/proxy/types/proxy.types';
import {
  type VpnAccount,
  type VpnProviderInfo,
  type ProxySource,
} from '@renderer/modules/Proxy/shared/types/source-domain.types';
import {
  type VpnAccountInput,
  type VpnActivateOptions,
  type VpnStartOptions,
} from '@renderer/modules/Proxy/features/vpn/types/vpn.types';
import { type WarpCreateInput } from '@renderer/modules/Proxy/features/vpn/providers/warp/warp.types';
import { type SourceInput } from '@renderer/modules/Proxy/features/sources/types/source.types';

// ─── proxy.service.ts ───
const SERVICE_NAME = 'proxy';

export const proxyHttp = createApiClient(SERVICE_NAME);

// ─── service-base-url.ts ───
export const getProxyServiceUrl = (): Promise<string> => resolveServiceBaseUrl('proxy');

// ─── proxy-api.types.ts ───
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

/** Response envelope returned by every Proxy server endpoint. */
export interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  error?: string;
}

// ─── proxy.api.ts ───
export const proxiesApi = {
  subscribe: (onUpdate: (proxy: Proxy) => void): (() => void) => {
    let source: EventSource | null = null;
    let closed = false;
    void getProxyServiceUrl().then((base) => {
      if (closed) return;
      source = new EventSource(`${base}/api/v1/proxies/events`);
      source.onmessage = (e): void => {
        try {
          onUpdate(JSON.parse(e.data) as Proxy);
        } catch (err) {
          console.warn('[Proxy] bad status event', err);
        }
      };
    });
    return () => {
      closed = true;
      source?.close();
    };
  },
  list: () => proxyHttp.send<Proxy[]>('GET', '/proxies?include=checks'),
  create: (input: ProxyInput) => proxyHttp.send<Proxy>('POST', '/proxies', input),
  createMany: (sourceId: string, items: ProxyDraft[]) =>
    proxyHttp.send<{ created: Proxy[]; skipped: { index: number; reason: string }[] }>(
      'POST',
      '/proxies/import',
      {
        sourceId,
        items,
      },
    ),
  test: (ids: string[]) => proxyHttp.send<Proxy[]>('POST', '/proxies/test', { ids }),
  removeMany: (ids: string[]) =>
    proxyHttp.send<{ deleted: number }>('POST', '/proxies/bulk-delete', { ids }),
};

// ─── vpn.api.ts ───
export const vpnApi = {
  providers: () => proxyHttp.send<VpnProviderInfo[]>('GET', '/vpn/providers'),
  create: (input: VpnAccountInput & { provider: string; name: string }) =>
    proxyHttp.send<VpnAccount>('POST', '/vpn/accounts', input),
  update: (id: string, input: VpnAccountInput) =>
    proxyHttp.send<VpnAccount>('PUT', `/vpn/accounts/${id}`, input),
  remove: (id: string) => proxyHttp.send<{ deleted: boolean }>('DELETE', `/vpn/accounts/${id}`),
  activate: (id: string, opts: VpnActivateOptions = {}) =>
    proxyHttp.send<VpnAccount>('POST', `/vpn/accounts/${id}/activate`, opts),
  start: (id: string, opts: VpnStartOptions = {}) =>
    proxyHttp.send<VpnAccount>('POST', `/vpn/accounts/${id}/start`, opts),
  stop: (id: string) => proxyHttp.send<VpnAccount>('POST', `/vpn/accounts/${id}/stop`),
};

export const listVpnAccounts = () => proxyHttp.send<VpnAccount[]>('GET', '/vpn/accounts');

// ─── warp.api.ts ───
export const warpApi = {
  create: (input: WarpCreateInput) =>
    proxyHttp.send<{ created: Proxy[]; errors: string[] }>('POST', '/warp/proxies', input),
  start: (id: string) => proxyHttp.send<Proxy>('POST', `/warp/proxies/${id}/start`, {}),
  stop: (id: string) => proxyHttp.send<Proxy>('POST', `/warp/proxies/${id}/stop`),
};

// ─── source.api.ts ───
interface ApiSource {
  id: string;
  name: string;
  type: string;
  websiteUrl: string;
  count: number;
  createdAt: string;
  updatedAt: string;
}

function fromSource(s: ApiSource): ProxySource {
  return {
    id: s.id,
    name: s.name,
    provider: s.type === 'vpn' ? 'warp' : '', // ASSUMED: the only vpn-type source outside /vpn/accounts is WARP
    type: 'vendor',
    url: s.websiteUrl || (s.type === 'vpn' ? 'https://one.one.one.one' : ''),
    description: '',
    count: s.count,
    lastSync: s.updatedAt,
    online: true,
    vpn: null,
  };
}

function fromAccount(a: VpnAccount): ProxySource {
  return {
    id: a.id,
    name: a.name,
    provider: a.provider,
    type: 'vpn',
    url: a.url,
    description: a.label,
    count: 0,
    lastSync: a.updatedAt,
    online: a.running,
    vpn: a,
  };
}

export const sourcesApi = {
  list: async (): Promise<ProxySource[]> => {
    const [sources, accounts] = await Promise.all([
      proxyHttp.send<ApiSource[]>('GET', '/sources'),
      listVpnAccounts(),
    ]);
    const accountIds = new Set(accounts.map((a) => a.id));
    return [
      ...sources.filter((s) => !accountIds.has(s.id)).map(fromSource),
      ...accounts.map(fromAccount),
    ];
  },
  create: (input: SourceInput & { name: string }) =>
    proxyHttp.send<ApiSource>('POST', '/sources', input),
  update: (id: string, input: SourceInput) =>
    proxyHttp.send<ApiSource>('PUT', `/sources/${id}`, input),
  remove: (id: string) => proxyHttp.send<{ deleted: boolean }>('DELETE', `/sources/${id}`),
};

// ─── proxy-api.facade.ts ───
/**
 * Backwards-compatible `proxyApi` facade: same shape and signatures as before the restructure, now
 * delegating to the per-feature API modules. Code inside the module uses the feature APIs directly.
 */
export const proxyApi = {
  sources: sourcesApi,
  proxies: proxiesApi,
  warp: warpApi,
  vpn: vpnApi,
};
