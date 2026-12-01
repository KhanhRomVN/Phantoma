import type { GitStatusPayload } from '../../models/git-status.types';
import type {
  GitRemoteState,
  GitSnapshot,
  GitSnapshotBody,
  GitSnapshotChangeKind,
  GitSnapshotFile,
} from '../../models/git-snapshot.types';

const TOP_DIFFS = 5;

export interface GitStatusSource {
  status(root: string): Promise<GitStatusPayload>;
}

export type GitSnapshotListener = (snapshot: GitSnapshot) => void;

interface Entry {
  root: string;
  revision: number;
  generation: number;
  stale: boolean;
  remote: GitRemoteState;
  listeners: Set<GitSnapshotListener>;
  snapshot?: GitSnapshot;
  fingerprint?: string;
  inflight?: Promise<GitSnapshot>;
}

function parseOutput(root: string, output: string) {
  const base = root.replace(/\/+$/, '');
  const staged: GitSnapshotFile[] = [];
  const unstaged: GitSnapshotFile[] = [];
  const fileStatus: Record<string, 'added' | 'modified'> = {};

  for (const line of output.split('\n')) {
    if (line.length < 4) continue;
    const x = line[0];
    const y = line[1];
    let rel = line.slice(3).trim();
    const arrow = rel.indexOf(' -> ');
    if (arrow >= 0) rel = rel.slice(arrow + 4);
    rel = rel.replace(/^"|"$/g, '').replace(/\/$/, '');
    if (!rel) continue;

    const code = x + y;
    const kind: GitSnapshotChangeKind = code.includes('D')
      ? 'deleted'
      : code === '??' || code.includes('A')
        ? 'added'
        : 'modified';

    if (x === '?' || y !== ' ') unstaged.push({ path: rel, kind });
    else if (x !== ' ') staged.push({ path: rel, kind });

    if (kind === 'deleted') continue;
    let abs = `${base}/${rel}`;
    fileStatus[abs] = kind;
    let idx = abs.lastIndexOf('/');
    while (idx > base.length) {
      abs = abs.slice(0, idx);
      if (kind === 'modified' || !fileStatus[abs]) fileStatus[abs] = kind;
      idx = abs.lastIndexOf('/');
    }
  }

  return { staged, unstaged, fileStatus };
}

function buildBody(root: string, payload: GitStatusPayload, remote: GitRemoteState): GitSnapshotBody {
  const { staged, unstaged, fileStatus } = parseOutput(root, payload.output);
  const diffs = Object.entries(payload.diffStats).map(([path, s]) => ({
    path,
    added: s.added,
    deleted: s.deleted,
  }));
  return {
    root,
    branch: payload.branch,
    staged,
    unstaged,
    committedFiles: payload.committedFiles,
    fileStatus,
    diffTotals: {
      added: diffs.reduce((n, d) => n + d.added, 0),
      deleted: diffs.reduce((n, d) => n + d.deleted, 0),
    },
    topDiffs: [...diffs]
      .sort((a, b) => b.added + b.deleted - (a.added + a.deleted))
      .slice(0, TOP_DIFFS),
    unpushedCount: payload.unpushedCommits.length,
    remote: { ...remote },
  };
}

export class GitSnapshotService {
  private readonly entries = new Map<string, Entry>();

  constructor(private readonly source: GitStatusSource) {}

  subscribe(root: string, listener: GitSnapshotListener): () => void {
    const entry = this.entryFor(root);
    entry.listeners.add(listener);
    return () => {
      entry.listeners.delete(listener);
      this.discardIfIdle(entry);
    };
  }

  get(root: string): Promise<GitSnapshot> {
    const entry = this.entries.get(root);
    if (entry?.snapshot && !entry.stale && entry.listeners.size > 0) {
      return Promise.resolve(entry.snapshot);
    }
    return this.refresh(root);
  }

  refresh(root: string): Promise<GitSnapshot> {
    const entry = this.entryFor(root);
    if (entry.inflight) return entry.inflight;

    const run = async (): Promise<GitSnapshot> => {
      try {
        for (;;) {
          const startGeneration = entry.generation;
          const payload = await this.source.status(root);
          const snapshot = this.publish(entry, payload, startGeneration);
          if (entry.generation === startGeneration) return snapshot;
        }
      } finally {
        entry.inflight = undefined;
        this.discardIfIdle(entry);
      }
    };

    entry.inflight = run();
    return entry.inflight;
  }

  invalidate(root: string): void {
    const entry = this.entries.get(root);
    if (!entry) return;
    entry.generation += 1;
    entry.stale = true;
  }

  touch(root: string): void {
    this.invalidate(root);
    const entry = this.entries.get(root);
    if (entry && entry.listeners.size > 0) void this.refresh(root).catch(() => undefined);
  }

  markRemote(root: string, result: { ok?: boolean; error?: string }): void {
    const entry = this.entries.get(root);
    if (!entry) return;
    entry.remote = {
      fetchedAt: result.error ? entry.remote.fetchedAt : Date.now(),
      error: result.error ?? null,
    };
    this.touch(root);
  }

  private entryFor(root: string): Entry {
    let entry = this.entries.get(root);
    if (!entry) {
      entry = {
        root,
        revision: 0,
        generation: 0,
        stale: true,
        remote: { fetchedAt: null, error: null },
        listeners: new Set(),
      };
      this.entries.set(root, entry);
    }
    return entry;
  }

  private discardIfIdle(entry: Entry): void {
    if (entry.listeners.size > 0 || entry.inflight) return;
    if (this.entries.get(entry.root) === entry) this.entries.delete(entry.root);
  }

  private publish(entry: Entry, payload: GitStatusPayload, startGeneration: number): GitSnapshot {
    const body = buildBody(entry.root, payload, entry.remote);
    const fingerprint = JSON.stringify(body);
    const current = entry.generation === startGeneration;

    if (entry.snapshot && entry.fingerprint === fingerprint) {
      if (current) entry.stale = false;
      return entry.snapshot;
    }

    entry.revision += 1;
    const snapshot: GitSnapshot = { ...body, revision: entry.revision, generatedAt: Date.now() };
    entry.snapshot = snapshot;
    entry.fingerprint = fingerprint;
    if (current) entry.stale = false;

    for (const listener of entry.listeners) {
      try {
        listener(snapshot);
      } catch {
        continue;
      }
    }
    return snapshot;
  }
}