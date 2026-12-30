import type { NetworkRequestDto } from '../../utils/network-event.util';

// In-memory, shared by all targets; clients clear it when switching target. Move to SQLite if history must survive restarts.
const MAX_REQUESTS = 50000;

export interface NetworkFilter {
  methods?: Record<string, boolean>;
  host?: { whitelist: string[] };
  status?: Record<string, boolean>;
  type?: Record<string, boolean>;
}

export interface NetworkQuery {
  offset: number;
  limit: number;
  search?: string;
  filter?: NetworkFilter;
}

const CATEGORY_RULES: Array<[string, RegExp, RegExp?]> = [
  ['xhr', /xhr|fetch/],
  ['js', /js|script/, /\.js(\?|$)/],
  ['css', /css/, /\.css(\?|$)/],
  ['img', /img|image|png|jpg|jpeg|gif|svg|ico|webp/, /\.(png|jpg|jpeg|gif|svg|ico|webp)(\?|$)/],
  ['media', /media|video|audio/, /\.(mp4|webm|ogg|mp3|wav)(\?|$)/],
  ['font', /font|woff|ttf/, /\.(woff|woff2|ttf|otf|eot)(\?|$)/],
  ['ws', /ws|websocket/],
  ['wasm', /wasm/, /\.wasm(\?|$)/],
  ['manifest', /manifest/, /manifest\.json(\?|$)/],
  ['doc', /doc|html/],
];

function getCategory(req: NetworkRequestDto): string {
  const type = (req.type || '').toLowerCase();
  if (req.protocol === 'ws' || req.protocol === 'wss') return 'ws';
  const rule = CATEGORY_RULES.find(([, byType, byPath]) => byType.test(type) || byPath?.test(req.path || ''));
  if (rule) return rule[0];
  return !type && !req.path?.includes('.') ? 'doc' : 'other';
}

function matchesFilter(req: NetworkRequestDto, filter: NetworkFilter): boolean {
  if (!req.host && !req.url) return true;
  if (req.method && filter.methods?.[req.method.toUpperCase()] === false) return false;

  const hosts = filter.host?.whitelist ?? [];
  if (hosts.length > 0 && !hosts.some((h) => req.host?.toLowerCase().includes(h.toLowerCase()))) {
    return false;
  }

  const failed = req.status === 0 && req.responseHeaders?.['X-Request-Status'] === 'Failed';
  if (filter.status?.[failed ? 'failed' : String(req.status)] === false) return false;

  return filter.type?.[getCategory(req)] !== false;
}

function matchesSearch(req: NetworkRequestDto, term: string): boolean {
  return [
    req.id,
    req.method,
    req.host,
    req.path,
    req.url,
    req.type,
    req.status,
    req.size,
    req.time,
    req.requestBody,
    req.responseBody,
    ...Object.entries(req.requestHeaders || {}).flat(),
    ...Object.entries(req.responseHeaders || {}).flat(),
  ].some((value) => String(value ?? '').toLowerCase().includes(term));
}

export type StoredRequest = NetworkRequestDto & { targetId?: string };

class NetworkStore {
  private requests = new Map<string, StoredRequest>();

  add(req: StoredRequest): void {
    if (this.requests.has(req.id)) return;
    this.requests.set(req.id, req);
    if (this.requests.size > MAX_REQUESTS) {
      this.requests.delete(this.requests.keys().next().value as string);
    }
  }

  update(id: string, updates: Partial<NetworkRequestDto>): void {
    const existing = this.requests.get(id);
    if (existing) this.requests.set(id, { ...existing, ...updates });
  }

  get(id: string): NetworkRequestDto | undefined {
    return this.requests.get(id);
  }

  query({ targetId, offset, limit, search, filter }: NetworkQuery & { targetId?: string }) {
    const term = search?.toLowerCase();
    const owned = [...this.requests.values()].filter((r) => !targetId || !r.targetId || r.targetId === targetId);
    const matched = owned
      .reverse()
      .filter((r) => (!filter || matchesFilter(r, filter)) && (!term || matchesSearch(r, term)));

    return {
      items: matched.slice(offset, offset + limit),
      totalMatched: matched.length,
      totalCount: owned.length,
    };
  }

  clear(targetId?: string): void {
    if (!targetId) {
      this.requests.clear();
      return;
    }
    for (const [id, req] of this.requests) {
      if (!req.targetId || req.targetId === targetId) this.requests.delete(id);
    }
  }
}

export const networkStore = new NetworkStore();