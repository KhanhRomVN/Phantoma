// ─── Imports ────────────────────────────────────────────────────────────
import { ApiResponse } from '@renderer/types/api';
import { resolveServiceBaseUrl, type ServiceName } from '@renderer/utils/resolve-service-base-url';

// ─── Constants ──────────────────────────────────────────────────────────
export class ApiService {
  constructor(
    private readonly resolveUrl: () => Promise<string> = () => resolveServiceBaseUrl('gateway'),
    private readonly resolveHeaders?: () => Promise<Record<string, string>>,
    private readonly timeoutMs?: number,
    private readonly unwrapData = false,
  ) {}

  send<T>(method: string, path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  async stream<T>(
    path: string,
    body: unknown,
    onProgress?: (data: any) => void,
    signal?: AbortSignal,
  ): Promise<T> {
    const res = await fetch(`${await this.resolveUrl()}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...(await this.resolveHeaders?.()),
      },
      body: JSON.stringify(body),
      signal,
    });
    if (!res.ok || !res.body) {
      const payload = await res.json().catch(() => null);
      throw new Error(payload?.error ?? `API error: ${res.status}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let result: T | undefined;
    let failure: string | undefined;

    const handle = (block: string) => {
      let name = 'message';
      const dataLines: string[] = [];
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) name = line.slice(6).trim();
        else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
      }
      if (dataLines.length === 0) return;
      const data = JSON.parse(dataLines.join('\n'));
      if (name === 'progress') onProgress?.(data);
      else if (name === 'result') result = data as T;
      else if (name === 'error') failure = data?.error ?? 'API stream error';
    };

    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1) {
        handle(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
        boundary = buffer.indexOf('\n\n');
      }
    }

    if (failure) throw new Error(failure);
    if (result === undefined) throw new Error('API stream ended without a result');
    return result;
  }

  /**
   * Generic request method cho tất cả API calls.
   * Xử lý JSON parsing, error handling, và response validation.
   */
  async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const url = `${await this.resolveUrl()}${path}`;
    const res = await fetch(url, {
      signal: this.timeoutMs ? AbortSignal.timeout(this.timeoutMs) : undefined,
      ...options,
      headers: {
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(await this.resolveHeaders?.()),
        ...options.headers,
      },
    });

    const text = await res.text();

    // Remove BOM if present (U+FEFF at start)
    let cleanedText = text;
    if (cleanedText.charCodeAt(0) === 0xfeff) {
      cleanedText = cleanedText.slice(1);
    }

    cleanedText = cleanedText.trim();

    let json: ApiResponse<T>;
    try {
      json = JSON.parse(cleanedText);
    } catch (parseError) {
      console.error('[ApiService] Failed to parse JSON. Raw response:', cleanedText);
      throw new Error(`Invalid JSON response: ${cleanedText.substring(0, 100)}...`);
    }

    const envelope = json as any;
    if (!res.ok || envelope?.success === false) {
      throw new Error(envelope?.error?.message ?? envelope?.error ?? `API error: ${res.status}`);
    }
    if (envelope && typeof envelope === 'object' && 'data' in envelope && ('success' in envelope || this.unwrapData)) {
      return envelope.data as T;
    }
    return envelope as T;
  }

  // Convenience methods

  async get<T>(path: string): Promise<T> {
    return this.request<T>(path);
  }

  async post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  async put<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  async del<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'DELETE' });
  }
}

export function createApiClient(name: ServiceName): ApiService {
  return new ApiService(async () => `${await resolveServiceBaseUrl(name)}/api/v1`);
}

export default ApiService;
