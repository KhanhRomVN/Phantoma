import { Request, Response } from 'express';
import type {
  GitFeedEvent,
  GitFeedSubscription,
  GitSnapshotFeedService,
} from '../../application/services/git/git-snapshot-feed.service';
import { openSse, SseChannel } from '../http/sse';

const HEARTBEAT_MS = 15000;

const send = (sse: SseChannel | undefined, event: GitFeedEvent): void => {
  sse?.send(event.name, event.payload, event.name === 'snapshot' ? event.payload.revision : undefined);
};

export class GitEventsController {
  constructor(private readonly feed: GitSnapshotFeedService) {}

  events = async (req: Request, res: Response): Promise<void> => {
    let sse: SseChannel | undefined;
    let subscription: GitFeedSubscription | undefined;
    let closed = false;

    req.on('close', () => {
      closed = true;
      void subscription?.unsubscribe();
    });

    const created = await this.feed.subscribe(req.query.root, (event) => send(sse, event), {
      remote: req.query.remote === '1',
      onClosed: () => sse?.close(),
    });
    subscription = created;

    if (closed) {
      await created.unsubscribe();
      return;
    }

    sse = openSse(res, { heartbeatMs: HEARTBEAT_MS, dropOnBackpressure: true });
    sse.send('ready', { root: created.root });
    send(sse, created.initial);
  };
}