/**
 * ------------------------------------------------------------------
 * Gateway Service
 * ------------------------------------------------------------------
 * Chuyển tiếp request tới bất kỳ cổng nào đang LISTEN trên máy này.
 * Không hardcode port: danh sách cổng hợp lệ lấy trực tiếp từ PortService.
 * ------------------------------------------------------------------
 */

import http from 'http';
import net from 'net';
import type { Duplex } from 'stream';
import type { Request, Response } from 'express';
import { AppError } from '../../errors/app.error';
import type { ListeningPort } from '../../types/system.type';
import type { PortService } from '../system/port.service';

const HOP_BY_HOP = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'host']);

export class GatewayService {
  constructor(
    private readonly ports: PortService,
    private readonly selfPort: () => number | null,
  ) {}

  async listTargets(query?: string): Promise<ListeningPort[]> {
    const self = this.selfPort();
    const all = await this.ports.list(query);
    return all.filter((p) => p.protocol === 'tcp' && p.port !== self);
  }

  /** Cổng → tên service (lấy từ field `service` của /health). Dùng chung cho mọi instance. */
  private static readonly identified = new Map<number, string>();

  private async probe(port: number): Promise<string | null> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 800);
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`, { signal: ctrl.signal });
      if (!res.ok) return null;
      const body = (await res.json()) as { service?: string; data?: { service?: string } };
      return body.service ?? body.data?.service ?? null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Service tự đăng ký khi khởi động: server xác minh lại bằng /health rồi mới nhận. */
  async register(port: number): Promise<{ service: string; port: number }> {
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new AppError('Invalid port', 400, 'INVALID_PORT');
    }
    if (!(await this.listTargets()).some((t) => t.port === port)) {
      throw new AppError(`Port ${port} is not listening on this device`, 502, 'PORT_NOT_LISTENING');
    }
    const service = await this.probe(port);
    if (!service) throw new AppError(`Port ${port} has no identifiable /health`, 422, 'UNIDENTIFIED');
    GatewayService.identified.set(port, service);
    return { service, port };
  }

  /** Danh sách service nhận diện được trên thiết bị; cổng đã đóng tự bị loại. */
  async services(): Promise<{ service: string; port: number }[]> {
    const targets = await this.listTargets();
    const live = new Set(targets.map((t) => t.port));
    for (const p of [...GatewayService.identified.keys()]) {
      if (!live.has(p)) GatewayService.identified.delete(p);
    }
    await Promise.all(
      targets
        .filter((t) => !GatewayService.identified.has(t.port))
        .map(async (t) => {
          const name = await this.probe(t.port);
          if (name) GatewayService.identified.set(t.port, name);
        }),
    );
    return [...GatewayService.identified]
      .map(([port, service]) => ({ service, port }))
      .sort((a, b) => a.port - b.port);
  }

  async resolve(service: string): Promise<number> {
    const found = (await this.services()).find((s) => s.service === service);
    if (!found) throw new AppError(`Service ${service} not found on this device`, 404, 'SERVICE_NOT_FOUND');
    return found.port;
  }

  async forward(port: number, req: Request, res: Response): Promise<void> {
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new AppError('Invalid port', 400, 'INVALID_PORT');
    }
    const targets = await this.listTargets();
    if (!targets.some((t) => t.port === port)) {
      throw new AppError(`Port ${port} is not listening on this device`, 502, 'PORT_NOT_LISTENING');
    }

    const headers = Object.fromEntries(
      Object.entries(req.headers).filter(([k]) => !HOP_BY_HOP.has(k)),
    );
    // ASSUMED: express.json đã đọc body ở app.ts nên phải serialize lại thay vì pipe
    const parsed = req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0;
    const payload = parsed ? Buffer.from(JSON.stringify(req.body)) : null;
    if (payload) {
      headers['content-type'] = 'application/json';
      headers['content-length'] = String(payload.length);
    }

    await new Promise<void>((resolve, reject) => {
      const upstream = http.request(
        { host: '127.0.0.1', port, method: req.method, path: req.url, headers },
        (up) => {
          res.writeHead(up.statusCode ?? 502, up.headers);
          up.pipe(res);
          up.on('end', resolve);
          up.on('error', reject);
        },
      );
      upstream.on('error', (err) => reject(new AppError(`Upstream ${port}: ${err.message}`, 502, 'UPSTREAM_ERROR')));
      if (payload) upstream.end(payload);
      else req.pipe(upstream);
    });
  }

  /** WebSocket/SSE-upgrade: `/api/v1/gateway/:port/<path>` → TCP thô tới 127.0.0.1:<port>. */
  async upgrade(req: http.IncomingMessage, socket: Duplex, head: Buffer): Promise<void> {
    const match = /^\/api\/v1\/gateway\/(?:s\/([\w-]+)|(\d+))(\/.*)?$/.exec(req.url ?? '');
    const port = match ? (match[2] ? Number(match[2]) : await this.resolve(match[1]).catch(() => NaN)) : NaN;
    const reject = (status: string): void => {
      socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
    };
    if (!match || !(await this.listTargets()).some((t) => t.port === port)) {
      reject('502 Bad Gateway');
      return;
    }
    const upstream = net.connect(port, '127.0.0.1', () => {
      const lines = [`${req.method} ${match[3] ?? '/'} HTTP/1.1`];
      for (let i = 0; i < req.rawHeaders.length; i += 2) {
        if (req.rawHeaders[i].toLowerCase() === 'host') continue;
        lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
      }
      lines.push(`Host: 127.0.0.1:${port}`);
      upstream.write(`${lines.join('\r\n')}\r\n\r\n`);
      if (head.length > 0) upstream.write(head);
      socket.pipe(upstream);
      upstream.pipe(socket);
    });
    upstream.on('error', () => reject('502 Bad Gateway'));
    socket.on('error', () => upstream.destroy());
    socket.on('close', () => upstream.destroy());
  }
}