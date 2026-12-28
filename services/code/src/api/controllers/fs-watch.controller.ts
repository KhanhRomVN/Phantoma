import { Request, Response } from 'express';
import type { FileWatcherService, WatchSubscription } from '../../application/services/fs/file-watcher.service';
import { openSse, SseChannel } from '../http/sse';

const HEARTBEAT_MS = 15000;

export class FsWatchController {
  constructor(private readonly watcher: FileWatcherService) {}

  events = async (req: Request, res: Response): Promise<void> => {
    let sse: SseChannel | undefined;
    let subscription: WatchSubscription | undefined;
    let closed = false;

    req.on('close', () => {
      closed = true;
      void subscription?.unsubscribe();
    });

    const created = await this.watcher.subscribe(
      req.query.root,
      (name, payload) => {
        const sequence = 'sequence' in payload ? payload.sequence : undefined;
        sse?.send(name, payload, sequence);
      },
      { onClosed: () => sse?.close() },
    );
    subscription = created;

    if (closed) {
      await created.unsubscribe();
      return;
    }

    sse = openSse(res, { heartbeatMs: HEARTBEAT_MS, dropOnBackpressure: true });
    sse.send('ready', { root: created.root, sequence: created.sequence });
  };
}