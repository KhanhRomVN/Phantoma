/**
 * ------------------------------------------------------------------
 * Code Events Client
 * ------------------------------------------------------------------
 * Nhận event filesystem/Git từ Code server qua SSE (fetch streaming),
 * dùng chung một stream cho mọi subscriber cùng root, tự reconnect với
 * backoff và báo resync khi mất event.
 *
 * Main types:
 * - FsChangeEvent     : Batch thay đổi file/thư mục đã gom ở server
 * - GitChangeEvent    : Thay đổi index/HEAD/refs của Git
 * - CodeEventListeners: Bộ callback của một subscriber
 *
 * Main constants:
 * - codeEvents : subscribe(root, listeners) trả về hàm unsubscribe
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
// ── Utils ──
import { resolveCodeBaseUrl } from '@renderer/api/code/code-base-url';

// ─── Types ───────────────────────────────────────────────────────────────────
export interface FsChangeEvent {
  root: string;
  sequence: number;
  changedDirectories: string[];
  changedPaths: string[];
  removedPaths: string[];
  rescanRequired: boolean;
  occurredAt: number;
}

export interface GitChangeEvent {
  root: string;
  sequence: number;
  reason: 'git-index' | 'git-head' | 'git-ref';
  occurredAt: number;
}

export interface CodeEventListeners {
  onFsChange?: (event: FsChangeEvent) => void;
  onGitChange?: (event: GitChangeEvent) => void;
  onResync?: () => void;
}

interface RootStream {
  listeners: Set<CodeEventListeners>;
  controller: AbortController;
}

// ─── Constants ───────────────────────────────────────────────────────────────
const MAX_BACKOFF_MS = 15000;
const streams = new Map<string, RootStream>();

// ─── Functions ───────────────────────────────────────────────────────────────
function dispatch(stream: RootStream, call: (listeners: CodeEventListeners) => void): void {
  stream.listeners.forEach((listeners) => {
    try {
      call(listeners);
    } catch (err) {
      console.error('[codeEvents] Listener error:', err);
    }
  });
}

export function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

export async function readEvents(
  body: ReadableStream<Uint8Array>,
  onEvent: (name: string, data: unknown) => void,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    let boundary = buffer.indexOf('\n\n');
    while (boundary !== -1) {
      const block = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      let name = 'message';
      const dataLines: string[] = [];
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) name = line.slice(6).trim();
        else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
      }
      if (dataLines.length > 0) {
        try {
          onEvent(name, JSON.parse(dataLines.join('\n')));
        } catch (err) {
          console.error('[codeEvents] Failed to parse event:', err);
        }
      }
      boundary = buffer.indexOf('\n\n');
    }
  }
}

// ASSUMED: token chưa được main cấp (giống client.ts) → chưa gửi header Authorization
async function run(root: string, stream: RootStream): Promise<void> {
  const { signal } = stream.controller;
  let attempt = 0;
  let connectedBefore = false;
  let lastSequence: number | undefined;

  while (!signal.aborted) {
    try {
      const url = `${await resolveCodeBaseUrl()}/api/v1/fs/events?root=${encodeURIComponent(root)}`;
      const res = await fetch(url, { headers: { Accept: 'text/event-stream' }, signal });
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
      attempt = 0;

      await readEvents(res.body, (name, data: any) => {
        if (name === 'ready') {
          lastSequence = data.sequence;
          if (connectedBefore) dispatch(stream, (l) => l.onResync?.());
          connectedBefore = true;
          return;
        }
        if (name === 'overflow') {
          dispatch(stream, (l) => l.onResync?.());
          return;
        }
        if (name !== 'fs-change' && name !== 'git-change') return;
        const gap = lastSequence !== undefined && data.sequence > lastSequence + 1;
        lastSequence = data.sequence;
        if (gap) dispatch(stream, (l) => l.onResync?.());
        if (name === 'fs-change') dispatch(stream, (l) => l.onFsChange?.(data as FsChangeEvent));
        else dispatch(stream, (l) => l.onGitChange?.(data as GitChangeEvent));
      });
    } catch (err) {
      if (signal.aborted) return;
      if (attempt === 0) console.error('[codeEvents] Stream error:', root, err);
    }
    if (signal.aborted) return;
    await wait(Math.min(1000 * 2 ** attempt, MAX_BACKOFF_MS), signal);
    attempt++;
  }
}

// ─── Constants ───────────────────────────────────────────────────────────────
export const codeEvents = {
  subscribe(root: string, listeners: CodeEventListeners): () => void {
    let stream = streams.get(root);
    if (!stream) {
      stream = { listeners: new Set(), controller: new AbortController() };
      streams.set(root, stream);
      void run(root, stream);
    }
    const current = stream;
    current.listeners.add(listeners);

    return () => {
      current.listeners.delete(listeners);
      if (current.listeners.size > 0) return;
      current.controller.abort();
      if (streams.get(root) === current) streams.delete(root);
    };
  },
};