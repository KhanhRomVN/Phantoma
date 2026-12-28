const DEFAULT_INTERVAL_MS = 30000;
const DEFAULT_MAX_BACKOFF_MS = 600000;

export interface GitFetchResult {
  ok?: boolean;
  output?: string;
  error?: string;
}

export type GitFetcher = (root: string) => Promise<GitFetchResult>;
export type GitFetchedHandler = (root: string, result: GitFetchResult) => void;

interface RootSchedule {
  refs: number;
  failures: number;
  timer?: NodeJS.Timeout;
}

export class GitRefreshScheduler {
  private readonly roots = new Map<string, RootSchedule>();
  private readonly inflight = new Map<string, Promise<GitFetchResult>>();
  private disposed = false;

  constructor(
    private readonly fetcher: GitFetcher,
    private readonly onFetched: GitFetchedHandler,
    private readonly intervalMs = DEFAULT_INTERVAL_MS,
    private readonly maxBackoffMs = DEFAULT_MAX_BACKOFF_MS,
  ) {}

  retain(root: string): () => void {
    if (this.disposed) return () => undefined;
    let entry = this.roots.get(root);
    if (!entry) {
      entry = { refs: 0, failures: 0 };
      this.roots.set(root, entry);
      this.schedule(root, entry);
    }
    entry.refs += 1;
    const owner = entry;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      owner.refs -= 1;
      if (owner.refs > 0) return;
      if (owner.timer) clearTimeout(owner.timer);
      owner.timer = undefined;
      if (this.roots.get(root) === owner) this.roots.delete(root);
    };
  }

  fetchNow(root: string): Promise<GitFetchResult> {
    const existing = this.inflight.get(root);
    if (existing) return existing;

    const run = (async (): Promise<GitFetchResult> => {
      let result: GitFetchResult;
      try {
        result = await this.fetcher(root);
      } catch (error) {
        result = { error: error instanceof Error ? error.message : String(error) };
      }
      const entry = this.roots.get(root);
      if (entry) entry.failures = result.error ? entry.failures + 1 : 0;
      this.onFetched(root, result);
      return result;
    })().finally(() => {
      this.inflight.delete(root);
    });

    this.inflight.set(root, run);
    return run;
  }

  async dispose(): Promise<void> {
    this.disposed = true;
    for (const entry of this.roots.values()) {
      if (entry.timer) clearTimeout(entry.timer);
      entry.timer = undefined;
    }
    this.roots.clear();
    await Promise.allSettled([...this.inflight.values()]);
  }

  private schedule(root: string, entry: RootSchedule): void {
    if (this.disposed) return;
    const delay = Math.min(this.intervalMs * 2 ** entry.failures, this.maxBackoffMs);
    entry.timer = setTimeout(() => {
      void this.tick(root, entry);
    }, delay);
  }

  private async tick(root: string, entry: RootSchedule): Promise<void> {
    entry.timer = undefined;
    await this.fetchNow(root);
    if (this.disposed || this.roots.get(root) !== entry) return;
    this.schedule(root, entry);
  }
}