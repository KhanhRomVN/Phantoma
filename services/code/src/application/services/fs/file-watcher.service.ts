import { randomUUID } from 'crypto';
import path from 'path';
import { AppError } from '../../errors/app.error';
import type {
  GitMetadataChangeReason,
  RawFileSystemEventType,
  WatchEventMap,
  WatchEventName,
} from '../../models/filesystem-event.types';
import type {
  FileSystemWatcherEvent,
  FileSystemWatcherPort,
  FileSystemWatchHandle,
} from '../../ports/filesystem-watcher.port';
import type { PathAccessPort } from '../../ports/path-access.port';

const FS_DEBOUNCE_MS = 300;
const FS_MAX_WAIT_MS = 1000;
const GIT_DEBOUNCE_MS = 200;
const GIT_MAX_WAIT_MS = 600;
const MAX_DIRECTORIES_PER_BATCH = 500;
const MAX_PATHS_PER_BATCH = 2000;

export type WatchListener = (name: WatchEventName, payload: WatchEventMap[WatchEventName]) => void;

export interface WatchSubscribeOptions {
  onClosed?: () => void;
}

export interface WatchSubscription {
  id: string;
  root: string;
  sequence: number;
  unsubscribe(): Promise<void>;
}

interface Subscriber {
  listener: WatchListener;
  onClosed?: () => void;
}

function createDebouncer(fn: () => void, wait: number, maxWait: number) {
  let timer: NodeJS.Timeout | undefined;
  let firstAt = 0;
  const run = () => {
    timer = undefined;
    firstAt = 0;
    fn();
  };
  return {
    trigger() {
      const now = Date.now();
      if (timer) clearTimeout(timer);
      else firstAt = now;
      timer = setTimeout(run, Math.max(0, Math.min(wait, firstAt + maxWait - now)));
    },
    cancel() {
      if (timer) clearTimeout(timer);
      timer = undefined;
      firstAt = 0;
    },
  };
}

class RootWatch {
  readonly subscribers = new Map<string, Subscriber>();
  readonly starting: Promise<void>;
  sequence = 0;

  private handle?: FileSystemWatchHandle;
  private readonly changedDirectories = new Set<string>();
  private readonly changedPaths = new Set<string>();
  private readonly removedPaths = new Set<string>();
  private readonly gitReasons = new Set<GitMetadataChangeReason>();
  private overflow = false;
  private readonly fsDebounce = createDebouncer(() => this.flushFs(), FS_DEBOUNCE_MS, FS_MAX_WAIT_MS);
  private readonly gitDebounce = createDebouncer(() => this.flushGit(), GIT_DEBOUNCE_MS, GIT_MAX_WAIT_MS);

  constructor(
    readonly root: string,
    port: FileSystemWatcherPort,
  ) {
    this.starting = port.watch(root, (event) => this.onEvent(event)).then((handle) => {
      this.handle = handle;
    });
    this.starting.catch(() => undefined);
  }

  async stop(): Promise<void> {
    this.fsDebounce.cancel();
    this.gitDebounce.cancel();
    await this.starting.catch(() => undefined);
    await this.handle?.close();
    this.handle = undefined;
  }

  closeSubscribers(): void {
    const subscribers = [...this.subscribers.values()];
    this.subscribers.clear();
    for (const subscriber of subscribers) {
      try {
        subscriber.onClosed?.();
      } catch {
        continue;
      }
    }
  }

  private onEvent(event: FileSystemWatcherEvent): void {
    if (event.kind === 'error') {
      this.emit('watch-error', { root: this.root, message: event.message, occurredAt: Date.now() });
      return;
    }
    if (event.kind === 'git') {
      this.gitReasons.add(event.reason);
      this.gitDebounce.trigger();
      return;
    }
    this.recordFsEvent(event.type, event.path);
  }

  private recordFsEvent(type: RawFileSystemEventType, filePath: string): void {
    if (!this.overflow) {
      if (type === 'unlinkDir' && filePath === this.root) this.overflow = true;
      this.changedDirectories.add(path.dirname(filePath));
      this.changedPaths.add(filePath);
      if (type === 'unlink' || type === 'unlinkDir') this.removedPaths.add(filePath);
      if (
        this.changedDirectories.size > MAX_DIRECTORIES_PER_BATCH ||
        this.changedPaths.size > MAX_PATHS_PER_BATCH ||
        this.removedPaths.size > MAX_PATHS_PER_BATCH
      ) {
        this.overflow = true;
      }
    }
    this.fsDebounce.trigger();
  }

  private flushFs(): void {
    const rescanRequired = this.overflow;
    const payload = {
      root: this.root,
      sequence: ++this.sequence,
      changedDirectories: rescanRequired ? [] : [...this.changedDirectories],
      changedPaths: rescanRequired ? [] : [...this.changedPaths],
      removedPaths: rescanRequired ? [] : [...this.removedPaths],
      rescanRequired,
      occurredAt: Date.now(),
    };
    this.changedDirectories.clear();
    this.changedPaths.clear();
    this.removedPaths.clear();
    this.overflow = false;
    this.emit('fs-change', payload);
  }

  private flushGit(): void {
    const reasons = [...this.gitReasons];
    this.gitReasons.clear();
    for (const reason of reasons) {
      this.emit('git-change', { root: this.root, sequence: ++this.sequence, reason, occurredAt: Date.now() });
    }
  }

  private emit<K extends WatchEventName>(name: K, payload: WatchEventMap[K]): void {
    for (const subscriber of this.subscribers.values()) {
      try {
        subscriber.listener(name, payload);
      } catch {
        continue;
      }
    }
  }
}

export class FileWatcherService {
  private readonly roots = new Map<string, RootWatch>();
  private disposePromise?: Promise<void>;
  private disposed = false;

  constructor(
    private readonly watcher: FileSystemWatcherPort,
    private readonly pathAccess: PathAccessPort,
  ) {}

  async subscribe(
    rootValue: unknown,
    listener: WatchListener,
    options: WatchSubscribeOptions = {},
  ): Promise<WatchSubscription> {
    if (this.disposed) throw new AppError('File watcher is shutting down', 503);
    const root = this.pathAccess.safePath(rootValue, 'root', { withinProject: true });

    let entry = this.roots.get(root);
    if (!entry) {
      entry = new RootWatch(root, this.watcher);
      this.roots.set(root, entry);
    }
    const watch = entry;
    const id = randomUUID();
    watch.subscribers.set(id, { listener, onClosed: options.onClosed });

    try {
      await watch.starting;
    } catch (error) {
      watch.subscribers.delete(id);
      await this.releaseIfEmpty(watch);
      throw error;
    }

    return {
      id,
      root,
      sequence: watch.sequence,
      unsubscribe: async () => {
        if (!watch.subscribers.delete(id)) return;
        await this.releaseIfEmpty(watch);
      },
    };
  }

  dispose(): Promise<void> {
    this.disposePromise ??= this.disposeAll();
    return this.disposePromise;
  }

  private async disposeAll(): Promise<void> {
    this.disposed = true;
    const entries = [...this.roots.values()];
    this.roots.clear();
    await Promise.allSettled(
      entries.map(async (entry) => {
        entry.closeSubscribers();
        await entry.stop();
      }),
    );
  }

  private async releaseIfEmpty(entry: RootWatch): Promise<void> {
    if (entry.subscribers.size > 0) return;
    if (this.roots.get(entry.root) === entry) this.roots.delete(entry.root);
    await entry.stop();
  }
}