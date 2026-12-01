import { createHash } from 'crypto';
import { AppError } from '../../errors/app.error';
import type { DesignStoragePort } from '../../ports/design/design-storage.port';
import type { PageCompilerPort } from '../../ports/design/page-compiler.port';
import type { PathAccessPort } from '../../ports/path-access.port';
import { requireString } from '../../validation/validation';

const MAX_CACHE_ENTRIES = 64;
const MAX_CONCURRENT_COMPILES = 2;
const PAGE_FILE_PATTERN = /\.(tsx|jsx)$/;

interface CacheEntry {
  hash: string;
  html: string;
}

export class DesignCompilerService {
  private readonly cache = new Map<string, CacheEntry>();
  private readonly inflight = new Map<string, Promise<string>>();
  private readonly waiters: Array<() => void> = [];
  private active = 0;

  constructor(
    private readonly storage: DesignStoragePort,
    private readonly compiler: PageCompilerPort,
    private readonly pathAccess: PathAccessPort,
  ) {}

  // ASSUMED: cache kiểm tra bằng hash nội dung nguồn mỗi lần render nên không cần watcher để invalidate — upgrade path: invalidate theo FileWatcherService để bỏ bước đọc nguồn
  render = async (rawProject: unknown, rawDesignId: unknown, rawPage: unknown): Promise<string> => {
    const projectPath = this.pathAccess.safePath(rawProject, 'projectPath', { withinProject: true });
    const designId = requireString(rawDesignId, 'designId');
    const pageFile = requireString(rawPage, 'page');
    if (!PAGE_FILE_PATTERN.test(pageFile)) throw new AppError('Invalid page file', 400);
    if (!(await this.storage.get(projectPath, designId))) throw new AppError('Design not found', 404);

    const designRoot = await this.storage.root(projectPath, designId);
    const pagePath = await this.storage.resolveFile(projectPath, designId, pageFile);
    const sources = await this.storage.readSources(projectPath, designId);

    const key = `${designRoot}|${pageFile}`;
    const hash = createHash('sha1').update(pageFile).update('\0').update(sources).digest('hex');
    const cached = this.cache.get(key);
    if (cached && cached.hash === hash) {
      this.cache.delete(key);
      this.cache.set(key, cached);
      return cached.html;
    }

    const flightKey = `${key}|${hash}`;
    let pending = this.inflight.get(flightKey);
    if (!pending) {
      pending = this.compileLimited({ designRoot, pagePath, sources }).then((html) => {
        this.remember(key, { hash, html });
        return html;
      });
      this.inflight.set(flightKey, pending);
      pending.then(
        () => this.inflight.delete(flightKey),
        () => this.inflight.delete(flightKey),
      );
    }
    return pending;
  };

  private remember(key: string, entry: CacheEntry): void {
    this.cache.delete(key);
    this.cache.set(key, entry);
    while (this.cache.size > MAX_CACHE_ENTRIES) {
      const oldest = this.cache.keys().next().value;
      if (oldest === undefined) break;
      this.cache.delete(oldest);
    }
  }

  private async compileLimited(input: Parameters<PageCompilerPort['compile']>[0]): Promise<string> {
    if (this.active >= MAX_CONCURRENT_COMPILES) {
      await new Promise<void>((resolve) => this.waiters.push(resolve));
    }
    this.active += 1;
    try {
      return await this.compiler.compile(input);
    } finally {
      this.active -= 1;
      this.waiters.shift()?.();
    }
  }
}