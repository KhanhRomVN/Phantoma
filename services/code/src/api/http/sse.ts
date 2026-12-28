import type { Response } from 'express';

export interface SseOptions {
  heartbeatMs?: number;
  dropOnBackpressure?: boolean;
}

export interface SseChannel {
  send: (event: string, data: unknown, id?: number | string) => void;
  close: () => void;
}

export function openSse(res: Response, options: SseOptions = {}): SseChannel {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  let paused = false;
  let dropped = 0;

  const heartbeat = options.heartbeatMs
    ? setInterval(() => {
        if (!res.writableEnded && !paused) res.write(': ping\n\n');
      }, options.heartbeatMs)
    : undefined;
  const stopHeartbeat = () => {
    if (heartbeat) clearInterval(heartbeat);
  };

  res.on('close', stopHeartbeat);
  res.on('drain', () => {
    paused = false;
    if (dropped > 0 && !res.writableEnded) {
      const count = dropped;
      dropped = 0;
      paused = !res.write(`event: overflow\ndata: ${JSON.stringify({ dropped: count })}\n\n`);
    }
  });

  return {
    send: (event, data, id) => {
      if (res.writableEnded) return;
      if (paused && options.dropOnBackpressure) {
        dropped++;
        return;
      }
      const idLine = id === undefined ? '' : `id: ${id}\n`;
      const flushed = res.write(`${idLine}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      if (!flushed) paused = true;
    },
    close: () => {
      stopHeartbeat();
      if (!res.writableEnded) res.end();
    },
  };
}