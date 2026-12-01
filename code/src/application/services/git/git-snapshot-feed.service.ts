import { randomUUID } from 'crypto';
import { AppError } from '../../errors/app.error';
import type { WatchEventMap, WatchEventName } from '../../models/filesystem-event.types';
import type { GitSnapshot } from '../../models/git-snapshot.types';
import type { PathAccessPort } from '../../ports/path-access.port';
import type { FileWatcherService, WatchSubscription } from '../fs/file-watcher.service';
import type { GitRefreshScheduler } from './git-refresh-scheduler.service';
import type { GitSnapshotService } from './git-snapshot.service';

const GIT_INTERNAL = /(^|\/)\.git(\/|$)/;

export interface GitFeedErrorPayload {
  root: string;
  message: string;
  occurredAt: number;
}

export type GitFeedEvent =
  | { name: 'snapshot'; payload: GitSnapshot }
  | { name: 'snapshot-error'; payload: GitFeedErrorPayload };

export type GitFeedListener = (event: GitFeedEvent) => void;

export interface GitFeedSubscribeOptions {
  remote?: boolean;
  onClosed?: () => void;
}

export interface GitFeedSubscription {
  id: string;
  root: string;
  initial: GitFeedEvent;
  unsubscribe(): Promise<void>;
}

interface Subscriber {
  listener: GitFeedListener;
  onClosed?: () => void;
  releaseRemote?: () => void;
}

interface RootFeed {
  root: string;
  subscribers: Map<string, Subscriber>;
  closed: boolean;
  watch: WatchSubscription;
  stopSnapshots: () => void;
  closeSubscribers: () => void;
}

const errorEvent = (root: string, error: unknown): GitFeedEvent => ({
  name: 'snapshot-error',
  payload: {
    root,
    message: error instanceof Error ? error.message : String(error),
    occurredAt: Date.now(),
  },
});

const affectsStatus = (name: WatchEventName, payload: WatchEventMap[WatchEventName]): boolean => {
  if (name === 'git-change') return true;
  if (name !== 'fs-change') return false;
  const event = payload as WatchEventMap['fs-change'];
  return event.rescanRequired || event.changedPaths.some((p) => !GIT_INTERNAL.test(p));
};

export class GitSnapshotFeedService {
  private readonly roots = new Map<string, Promise<RootFeed>>();
  private disposePromise?: Promise<void>;
  private disposed = false;

  constructor(
    private readonly watcher: FileWatcherService,
    private readonly snapshots: GitSnapshotService,
    private readonly scheduler: GitRefreshScheduler,
    private readonly pathAccess: PathAccessPort,
  ) {}

  async subscribe(
    rootValue: unknown,
    listener: GitFeedListener,
    options: GitFeedSubscribeOptions = {},
  ): Promise<GitFeedSubscription> {
    if (this.disposed) throw new AppError('Git feed is shutting down', 503);
    const root = this.pathAccess.safePath(rootValue, 'root', { withinProject: true });

    let feed: RootFeed;
    for (;;) {
      let pending = this.roots.get(root);
      if (!pending) {
        pending = this.open(root);
        this.roots.set(root, pending);
        const created = pending;
        created.catch(() => {
          if (this.roots.get(root) === created) this.roots.delete(root);
        });
      }
      feed = await pending;
      if (!feed.closed) break;
    }

    const id = randomUUID();
    feed.subscribers.set(id, {
      listener,
      onClosed: options.onClosed,
      releaseRemote: options.remote ? this.scheduler.retain(root) : undefined,
    });

    const initial = await this.snapshots.get(root).then(
      (snapshot): GitFeedEvent => ({ name: 'snapshot', payload: snapshot }),
      (error): GitFeedEvent => errorEvent(root, error),
    );

    const owner = feed;
    return {
      id,
      root,
      initial,
      unsubscribe: async () => {
        const subscriber = owner.subscribers.get(id);
        if (!subscriber) return;
        owner.subscribers.delete(id);
        subscriber.releaseRemote?.();
        if (owner.subscribers.size === 0) await this.close(owner);
      },
    };
  }

  dispose(): Promise<void> {
    this.disposePromise ??= this.disposeAll();
    return this.disposePromise;
  }

  private async open(root: string): Promise<RootFeed> {
    const subscribers = new Map<string, Subscriber>();

    const emit = (event: GitFeedEvent) => {
      for (const subscriber of subscribers.values()) {
        try {
          subscriber.listener(event);
        } catch {
          continue;
        }
      }
    };

    const closeSubscribers = () => {
      const closing = [...subscribers.values()];
      subscribers.clear();
      for (const subscriber of closing) {
        subscriber.releaseRemote?.();
        try {
          subscriber.onClosed?.();
        } catch {
          continue;
        }
      }
    };

    const refresh = () => {
      this.snapshots.invalidate(root);
      this.snapshots.refresh(root).catch((error) => emit(errorEvent(root, error)));
    };

    const stopSnapshots = this.snapshots.subscribe(root, (snapshot) =>
      emit({ name: 'snapshot', payload: snapshot }),
    );

    try {
      const watch = await this.watcher.subscribe(
        root,
        (name, payload) => {
          if (affectsStatus(name, payload)) refresh();
        },
        { onClosed: closeSubscribers },
      );
      return { root, subscribers, closed: false, watch, stopSnapshots, closeSubscribers };
    } catch (error) {
      stopSnapshots();
      throw error;
    }
  }

  private async close(feed: RootFeed): Promise<void> {
    if (feed.closed) return;
    feed.closed = true;
    this.roots.delete(feed.root);
    feed.stopSnapshots();
    await feed.watch.unsubscribe();
  }

  private async disposeAll(): Promise<void> {
    this.disposed = true;
    const pending = [...this.roots.values()];
    this.roots.clear();
    await Promise.allSettled(
      pending.map(async (promise) => {
        const feed = await promise;
        feed.closed = true;
        feed.closeSubscribers();
        feed.stopSnapshots();
        await feed.watch.unsubscribe();
      }),
    );
  }
}