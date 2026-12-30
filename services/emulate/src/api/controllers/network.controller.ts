import type { Request, Response } from 'express';
import { networkStore, type NetworkFilter } from '../../services/realtime/network-store.service';

import { webSocketStore } from '../../services/realtime/websocket-store.service';

const MAX_LIMIT = 1000;

export const networkController = {
  webSockets(req: Request, res: Response): void {
    res.json(webSocketStore.list(req.query.targetId ? String(req.query.targetId) : undefined));
  },

  async send(req: Request, res: Response): Promise<void> {
    const { url, method = 'GET', headers, body } = req.body ?? {};
    if (!/^https?:\/\//i.test(url ?? '')) {
      res.status(400).json({ error: 'url must be http(s)' });
      return;
    }
    try {
      const response = await fetch(url, {
        method,
        // Node fetch rejects or mis-sends captured hop-by-hop and HTTP/2 pseudo headers
        headers: Object.fromEntries(
          Object.entries((headers ?? {}) as Record<string, string>).filter(
            ([key]) => !/^(:|host$|content-length$|connection$|accept-encoding$)/i.test(key),
          ),
        ),
        body: ['GET', 'HEAD'].includes(method) ? undefined : body || undefined,
        signal: AbortSignal.timeout(30000),
      });
      res.json({
        status: response.status,
        headers: Object.fromEntries(response.headers),
        body: await response.text(),
      });
    } catch (error) {
      res.json({ status: 0, headers: {}, body: String(error) });
    }
  },

  list(req: Request, res: Response): void {
    let filter: NetworkFilter | undefined;
    try {
      filter = req.query.filter ? JSON.parse(String(req.query.filter)) : undefined;
    } catch {
      res.status(400).json({ error: 'Invalid filter JSON' });
      return;
    }

    res.json(
      networkStore.query({
        targetId: req.query.targetId ? String(req.query.targetId) : undefined,
        offset: Math.max(0, Number(req.query.offset) || 0),
        limit: Math.min(MAX_LIMIT, Math.max(1, Number(req.query.limit) || 100)),
        search: req.query.search ? String(req.query.search) : undefined,
        filter,
      }),
    );
  },

  detail(req: Request, res: Response): void {
    const item = networkStore.get(String(req.params.id));
    if (!item) {
      res.status(404).json({ error: 'Request not found' });
      return;
    }
    res.json(item);
  },

  clear(req: Request, res: Response): void {
    networkStore.clear(req.query.targetId ? String(req.query.targetId) : undefined);
    res.status(204).end();
  },
};