import type { IncomingMessage, Server } from 'http';
import type { Duplex } from 'stream';
import { WebSocketServer, WebSocket, type RawData } from 'ws';
import type { TerminalSessionService } from '../../application/services/terminal/terminal-session.service';
import type { TerminalTicketService } from '../../application/services/terminal/terminal-ticket.service';
import {
  TERMINAL_WS_MAX_PAYLOAD,
  TERMINAL_WS_PATH,
  type TerminalClientMessage,
  type TerminalServerMessage,
} from '../contracts/terminal.contract';

const HEARTBEAT_MS = 30000;
const MAX_BUFFERED_BYTES = 8 * 1024 * 1024;

function parseMessage(raw: RawData): TerminalClientMessage | null {
  try {
    const msg = JSON.parse(raw.toString());
    if (msg?.type === 'write' && typeof msg.terminalId === 'string' && typeof msg.data === 'string') {
      return msg;
    }
    if (msg?.type === 'resize' && typeof msg.terminalId === 'string') return msg;
    return null;
  } catch {
    return null;
  }
}

export class TerminalGateway {
  private readonly wss = new WebSocketServer({ noServer: true, maxPayload: TERMINAL_WS_MAX_PAYLOAD });
  private readonly alive = new Map<WebSocket, boolean>();
  private heartbeat: NodeJS.Timeout | null = null;

  constructor(
    private readonly sessions: TerminalSessionService,
    private readonly tickets: TerminalTicketService,
    private readonly allowedOrigins: string[],
  ) {}

  attach(server: Server): void {
    server.on('upgrade', (req, socket, head) => this.handleUpgrade(req, socket, head));
    this.heartbeat = setInterval(() => this.ping(), HEARTBEAT_MS);
    this.heartbeat.unref();
  }

  dispose(): void {
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
    this.alive.forEach((_alive, ws) => ws.terminate());
    this.alive.clear();
    this.wss.close();
  }

  private handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer): void {
    const url = new URL(req.url ?? '', 'http://localhost');
    if (url.pathname !== TERMINAL_WS_PATH) return;
    const origin = req.headers.origin;
    if (this.allowedOrigins.length > 0 && (!origin || !this.allowedOrigins.includes(origin))) {
      this.reject(socket, 403, 'Forbidden');
      return;
    }
    const clientId = this.tickets.redeem(url.searchParams.get('ticket'));
    if (!clientId) {
      this.reject(socket, 401, 'Unauthorized');
      return;
    }
    this.wss.handleUpgrade(req, socket, head, (ws) => this.onConnection(ws, clientId));
  }

  private reject(socket: Duplex, status: number, text: string): void {
    socket.write(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\n\r\n`);
    socket.destroy();
  }

  private onConnection(ws: WebSocket, clientId: string): void {
    this.alive.set(ws, true);
    const detach = this.sessions.attach(clientId, (event) => this.send(ws, event));

    ws.on('pong', () => this.alive.set(ws, true));
    ws.on('message', (raw) => this.onMessage(ws, clientId, raw));
    ws.on('error', () => ws.terminate());
    ws.on('close', () => {
      this.alive.delete(ws);
      detach();
    });

    this.send(ws, { type: 'ready' });
  }

  private onMessage(ws: WebSocket, clientId: string, raw: RawData): void {
    const msg = parseMessage(raw);
    if (!msg) {
      this.send(ws, { type: 'error', message: 'Invalid message' });
      return;
    }
    try {
      if (msg.type === 'write') this.sessions.write(clientId, msg.terminalId, msg.data);
      else this.sessions.resize(clientId, msg.terminalId, msg.cols, msg.rows);
    } catch (err) {
      this.send(ws, { type: 'error', message: err instanceof Error ? err.message : 'Terminal error' });
    }
  }

  private send(ws: WebSocket, message: TerminalServerMessage): void {
    if (ws.readyState !== WebSocket.OPEN) return;
    if (ws.bufferedAmount > MAX_BUFFERED_BYTES) {
      ws.close(1013, 'Backpressure');
      return;
    }
    ws.send(JSON.stringify(message));
  }

  private ping(): void {
    this.alive.forEach((isAlive, ws) => {
      if (!isAlive) {
        ws.terminate();
        return;
      }
      this.alive.set(ws, false);
      ws.ping();
    });
  }
}