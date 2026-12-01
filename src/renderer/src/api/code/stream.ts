/**
 * ------------------------------------------------------------------
 * Code API Stream
 * ------------------------------------------------------------------
 * Gọi endpoint POST của Code server trả về SSE (event progress / result /
 * error) và resolve với payload của event result.
 *
 * Main functions:
 * - streamRequest() : Gửi request, phát progress, trả về kết quả cuối
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
// ── Utils ──
import { resolveCodeBaseUrl } from './code-base-url';

// ─── Functions ───────────────────────────────────────────────────────────────
// ASSUMED: token chưa được main cấp (giống client.ts) → chưa gửi header Authorization
export async function streamRequest<T>(
  path: string,
  body: unknown,
  onProgress?: (data: any) => void,
  signal?: AbortSignal,
): Promise<T> {
  const res = await fetch(`${await resolveCodeBaseUrl()}/api/v1${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) {
    const payload = await res.json().catch(() => null);
    throw new Error(payload?.error ?? `Code server error (HTTP ${res.status})`);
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
    else if (name === 'error') failure = data?.error ?? 'Code server error';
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
  if (result === undefined) throw new Error('Code server stream ended without a result');
  return result;
}