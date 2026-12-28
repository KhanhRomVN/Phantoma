import type { FileSystemReadPort } from '../../ports/filesystem.port';

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 500;
const INDEX_TTL_MS = 5000;

interface IndexEntry {
  files: string[];
  lower: string[];
  at: number;
}

export function scoreMatch(lowerPath: string, query: string): number {
  const name = lowerPath.slice(lowerPath.lastIndexOf('/') + 1);
  if (name === query) return 1000;
  if (name.startsWith(query)) return 800 - name.length;
  if (name.includes(query)) return 600 - name.length;
  if (lowerPath.includes(query)) return 400 - lowerPath.length;
  let qi = 0;
  for (let i = 0; i < lowerPath.length && qi < query.length; i++) {
    if (lowerPath[i] === query[qi]) qi++;
  }
  return qi === query.length ? 100 - lowerPath.length : -1;
}

export class QuickOpenService {
  // TTL cache — upgrade path: invalidate by FileWatcherService events
  private readonly cache = new Map<string, IndexEntry>();
  private readonly inflight = new Map<string, Promise<IndexEntry>>();

  constructor(private readonly fsRead: FileSystemReadPort) {}

  async search(root: string, rawQuery: string, limit?: number): Promise<{ files: string[] }> {
    const query = rawQuery.trim().toLowerCase();
    if (!query) return { files: [] };
    const max = Math.min(Math.max(Math.floor(limit ?? DEFAULT_LIMIT), 1), MAX_LIMIT);
    const index = await this.getIndex(root);
    const scored: Array<{ file: string; score: number }> = [];
    for (let i = 0; i < index.files.length; i++) {
      const score = scoreMatch(index.lower[i], query);
      if (score >= 0) scored.push({ file: index.files[i], score });
    }
    scored.sort((a, b) => b.score - a.score);
    return { files: scored.slice(0, max).map((x) => x.file) };
  }

  private async getIndex(root: string): Promise<IndexEntry> {
    const cached = this.cache.get(root);
    if (cached && Date.now() - cached.at < INDEX_TTL_MS) return cached;
    const running = this.inflight.get(root);
    if (running) return running;
    const task = this.fsRead
      .listProjectFiles(root)
      .then(({ files }) => {
        const entry: IndexEntry = { files, lower: files.map((f) => f.toLowerCase()), at: Date.now() };
        this.cache.set(root, entry);
        return entry;
      })
      .finally(() => this.inflight.delete(root));
    this.inflight.set(root, task);
    return task;
  }
}