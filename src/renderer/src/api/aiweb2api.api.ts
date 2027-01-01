import { useEffect, useState } from 'react';
import { resolveServiceBaseUrl } from '@renderer/utils/resolve-service-base-url';
import { getFaviconUrl } from '@renderer/utils/favicon';
import type {
  ModelDistributionEntry,
  StatsPeriod,
  StatsSnapshot,
  UsageEntry,
} from '@renderer/widgets/Zen/features/home/data/dashboard.types';

export async function aiweb2apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const base = await resolveServiceBaseUrl('aiweb2api');
  if (!base) throw new Error('AIWeb2API is not available');
  const headers = new Headers(init?.headers);
  if (!headers.has('Content-Type') && typeof init?.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(`${base}${path}`, { ...init, headers });
}

/** URL của AIWeb2API; rỗng khi backend chưa đăng ký. Hỏi lại mỗi 5s để theo kịp port mới. */
export const useAiweb2apiUrl = (): string => {
  const [url, setUrl] = useState('');

  useEffect(() => {
    let alive = true;
    const load = () =>
      resolveServiceBaseUrl('aiweb2api')
        .then((next) => alive && setUrl(next))
        .catch(() => alive && setUrl(''));
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  return url;
};
async function getJson(url: string, signal?: AbortSignal): Promise<any | null> {
  try {
    const res = await aiweb2apiFetch(url, { signal });
    if (!res.ok) return null;
    const body = await res.json();
    return body?.success && body.data ? body.data : null;
  } catch (err) {
    if (signal?.aborted) throw err;
    console.warn('[Home] Request failed:', url, err);
    return null;
  }
}

export async function fetchUsageStats(
  period: StatsPeriod,
  offset: number,
  signal?: AbortSignal,
): Promise<StatsSnapshot | null> {
  // 'all' dùng dữ liệu year/offset 0 (giữ nguyên hành vi cũ)
  const p = period === 'all' ? 'year' : period;
  const o = period === 'all' ? 0 : offset;
  const data = await getJson(`/v1/stats?period=${p}&offset=${o}`, signal);
  if (!data) return null;

  const usage: UsageEntry[] = Array.isArray(data.usage) ? data.usage : [];
  const models: ModelDistributionEntry[] = (Array.isArray(data.models) ? data.models : [])
    .filter((m: ModelDistributionEntry) => m.total_requests > 0)
    .sort(
      (a: ModelDistributionEntry, b: ModelDistributionEntry) => b.total_requests - a.total_requests,
    );

  return {
    periodTokens: usage.reduce((s, u) => s + (u.tokens || 0), 0),
    periodRequests: usage.reduce((s, u) => s + (u.requests || 0), 0),
    favoriteModel: models[0]?.model_id ?? '—',
    modelDistribution: models.slice(0, 5),
    dailyUsage: usage,
  };
}

export async function fetchAccountCount(signal?: AbortSignal): Promise<number | null> {
  const data = await getJson('/v1/accounts?page=1&limit=1000', signal);
  if (!data) return null;
  return data.total ?? data.accounts?.length ?? 0;
}

export async function fetchProviderFavicons(
  signal?: AbortSignal,
): Promise<Record<string, string> | null> {
  const data = await getJson('/v1/providers', signal);
  if (!Array.isArray(data)) return null;
  const favicons: Record<string, string> = {};
  for (const p of data) {
    if (p.provider_id && p.website) {
      try {
        favicons[p.provider_id] = getFaviconUrl(p.website);
      } catch {
        console.warn('[Home] Invalid website URL for favicon:', p.website);
      }
    }
  }
  return favicons;
}
