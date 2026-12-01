/**
 * ------------------------------------------------------------------
 * Git Snapshot Client
 * ------------------------------------------------------------------
 * Nhận Git snapshot từ Code server qua SSE (fetch streaming), dùng chung
 * một stream cho mọi subscriber cùng root, tự reconnect với backoff.
 *
 * Main types:
 * - GitSnapshot : Read model Git dùng chung cho FooterBar/Explorer/hooks
 *
 * Main constants:
 * - gitSnapshots : subscribe(root, listener, options) trả về hàm unsubscribe
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
// ── Utils ──
import { resolveCodeBaseUrl } from '@renderer/api/code/code-base-url';
import { readEvents, wait } from './code-events.client';

// ─── Types ───────────────────────────────────────────────────────────────────
export type GitSnapshotChangeKind = 'added' | 'modified' | 'deleted';

export interface GitSnapshotFile {
  path: string;
  kind: GitSnapshotChangeKind;
}

export interface GitSnapshotDiff {
  path: string;
  added: number;
  deleted: number;
}

export interface GitSnapshot {
  root: string;
  revision: number;
  generatedAt: number;
  branch: string;
  staged: GitSnapshotFile[];
  unstaged: GitSnapshotFile[];
  committedFiles: string[];
  fileStatus: Record<string, 'added' | 'modified'>;
  diffTotals: { added: number; deleted: number };
  topDiffs: GitSnapshotDiff[];
  unpushedCount: number;
  remote: { fetchedAt: number | null; error: string | null };
}

export type GitSnapshotListener = (snapshot: GitSnapshot | null) => void;

interface SnapshotStream {
  key: string;
  listeners: Set<GitSnapshotListener>;
  controller: AbortController;
  latest: GitSnapshot | null;
}

// ─── Constants ───────────────────────────────────────────────────────────────
const MAX_BACKOFF_MS = 15000;
const streams = new Map<string, SnapshotStream>();

// ─── Functions ───────────────────────────────────────────────────────────────
function publish(stream: SnapshotStream, snapshot: GitSnapshot | null): void {
  stream.latest = snapshot;
  stream.listeners.forEach((listener) => {
    try {
      listener(snapshot);
    } catch (err) {
      console.error('[gitSnapshots] Listener error:', err);
    }
  });
}

async function run(root: string, remote: boolean, stream: SnapshotStream): Promise<void> {
  const { signal } = stream.controller;
  let attempt = 0;

  while (!signal.aborted) {
    let lastRevision = 0;
    try {
      const base = await resolveCodeBaseUrl();
      const url = `${base}/api/v1/git/events?root=${encodeURIComponent(root)}&remote=${remote ? 1 : 0}`;
      const res = await fetch(url, { headers: { Accept: 'text/event-stream' }, signal });
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
      attempt = 0;

      await readEvents(res.body, (name, data: any) => {
        if (name === 'ready' || name === 'overflow') {
          lastRevision = 0;
          return;
        }
        if (name === 'snapshot-error') {
          publish(stream, null);
          return;
        }
        if (name !== 'snapshot') return;
        if (data.revision <= lastRevision) return;
        lastRevision = data.revision;
        publish(stream, data as GitSnapshot);
      });
    } catch (err) {
      if (signal.aborted) return;
      if (attempt === 0) console.error('[gitSnapshots] Stream error:', root, err);
    }
    if (signal.aborted) return;
    await wait(Math.min(1000 * 2 ** attempt, MAX_BACKOFF_MS), signal);
    attempt++;
  }
}

// ─── Constants ───────────────────────────────────────────────────────────────
export const gitSnapshots = {
  latest(root: string): GitSnapshot | null {
    return streams.get(`${root}|1`)?.latest ?? streams.get(`${root}|0`)?.latest ?? null;
  },
  subscribe(
    root: string,
    listener: GitSnapshotListener,
    options: { remote?: boolean } = {},
  ): () => void {
    const remote = options.remote === true;
    const key = `${root}|${remote ? 1 : 0}`;
    let stream = streams.get(key);
    if (!stream) {
      stream = { key, listeners: new Set(), controller: new AbortController(), latest: null };
      streams.set(key, stream);
      void run(root, remote, stream);
    }
    const current = stream;
    current.listeners.add(listener);
    if (current.latest) listener(current.latest);

    return () => {
      current.listeners.delete(listener);
      if (current.listeners.size > 0) return;
      current.controller.abort();
      if (streams.get(key) === current) streams.delete(key);
    };
  },
};