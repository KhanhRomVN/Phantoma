import { toDisplayCommand } from '../../../utils/command-display.util';
import { AppError } from '../../errors/app.error';
import type { PathAccessPort } from '../../ports/path-access.port';
import type { ProcessInspectorPort } from '../../ports/terminal/process-inspector.port';
import type { PtyPort, PtyProcess } from '../../ports/terminal/pty.port';
import { requireString } from '../../validation/validation';

export type TerminalEvent =
  | { type: 'data'; terminalId: string; data: string }
  | { type: 'exit'; terminalId: string; exitCode: number; signal?: number }
  | {
      type: 'process-info';
      terminalId: string;
      panelId?: string;
      sessionId?: string;
      command: string;
      displayCommand: string;
      ports: number[];
      alive: boolean;
    };

export type TerminalListener = (event: TerminalEvent) => void;

export interface CreateTerminalInput {
  clientId: unknown;
  cwd: unknown;
  panelId?: unknown;
  sessionId?: unknown;
  terminalId?: unknown;
  cols?: unknown;
  rows?: unknown;
}

interface Session {
  id: string;
  clientId: string;
  panelId?: string;
  sessionId?: string;
  pty: PtyProcess;
  signature: string;
  pending: TerminalEvent[];
  pendingChars: number;
}

const POLL_INTERVAL_MS = 2000;
const ORPHAN_GRACE_MS = 10000;
const MAX_SESSIONS = 64;
const MAX_WRITE_CHARS = 1024 * 1024;
const MAX_PENDING_CHARS = 256 * 1024;
const DEFAULT_COLS = 80;
const DEFAULT_ROWS = 24;
const TERMINAL_ID_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;

const clampInt = (value: unknown, fallback: number, min: number, max: number): number => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(Math.max(Math.floor(n), min), max) : fallback;
};

const optionalString = (value: unknown): string | undefined =>
  typeof value === 'string' && value ? value : undefined;

function buildChildren(table: Map<number, { pid: number; ppid: number }>): Map<number, number[]> {
  const children = new Map<number, number[]>();
  for (const { pid, ppid } of table.values()) {
    const siblings = children.get(ppid) ?? [];
    siblings.push(pid);
    children.set(ppid, siblings);
  }
  return children;
}

function collectDescendants(rootPid: number, children: Map<number, number[]>): number[] {
  const descendants: number[] = [];
  const queue = [rootPid];
  while (queue.length > 0) {
    const pid = queue.shift()!;
    for (const child of children.get(pid) ?? []) {
      descendants.push(child);
      queue.push(child);
    }
  }
  return descendants;
}

export class TerminalSessionService {
  private readonly sessions = new Map<string, Session>();
  private readonly listeners = new Map<string, TerminalListener>();
  private readonly orphanTimers = new Map<string, NodeJS.Timeout>();
  private pollTimer: NodeJS.Timeout | null = null;
  private polling = false;

  constructor(
    private readonly ptyPort: PtyPort,
    private readonly inspector: ProcessInspectorPort,
    private readonly pathAccess: PathAccessPort,
    private readonly newId: () => string,
  ) {}

  attach(rawClientId: unknown, listener: TerminalListener): () => void {
    const clientId = requireString(rawClientId, 'clientId');
    const timer = this.orphanTimers.get(clientId);
    if (timer) {
      clearTimeout(timer);
      this.orphanTimers.delete(clientId);
    }
    this.listeners.set(clientId, listener);
    for (const session of this.sessions.values()) {
      if (session.clientId !== clientId) continue;
      const pending = session.pending;
      session.pending = [];
      session.pendingChars = 0;
      pending.forEach(listener);
    }
    this.startPolling();
    return () => this.detach(clientId, listener);
  }

  async create(input: CreateTerminalInput): Promise<{ terminalId: string; pid: number; shell: string }> {
    const clientId = requireString(input.clientId, 'clientId');
    // ASSUMED: cwd phải nằm trong worktree đã đăng ký — upgrade path: policy cwd riêng cho terminal
    const cwd = this.pathAccess.safePath(input.cwd, 'cwd', { withinProject: true });
    const panelId = optionalString(input.panelId);

    const stale = [...this.sessions.values()].filter(
      (s) => s.clientId === clientId && !!panelId && s.panelId === panelId,
    );
    await Promise.all(stale.map((s) => this.killSession(s)));

    if (this.sessions.size >= MAX_SESSIONS) throw new AppError('Too many terminal sessions', 429);
    const requestedId = optionalString(input.terminalId);
    if (requestedId && (!TERMINAL_ID_PATTERN.test(requestedId) || this.sessions.has(requestedId))) {
      throw new AppError('Invalid terminal id', 400);
    }

    const pty = this.ptyPort.spawn({
      cwd,
      cols: clampInt(input.cols, DEFAULT_COLS, 1, 1000),
      rows: clampInt(input.rows, DEFAULT_ROWS, 1, 1000),
    });
    const session: Session = {
      id: requestedId ?? this.newId(),
      clientId,
      panelId,
      sessionId: optionalString(input.sessionId),
      pty,
      signature: '',
      pending: [],
      pendingChars: 0,
    };
    this.sessions.set(session.id, session);

    pty.onData((data) => this.emit(session, { type: 'data', terminalId: session.id, data }));
    pty.onExit(({ exitCode, signal }) => {
      this.emit(session, { type: 'exit', terminalId: session.id, exitCode, signal });
      this.emitInfo(session, '', [], false);
      this.sessions.delete(session.id);
      this.stopPollingIfIdle();
    });

    this.startPolling();
    return { terminalId: session.id, pid: pty.pid, shell: pty.shell };
  }

  write(clientId: unknown, terminalId: unknown, data: unknown): void {
    const session = this.owned(clientId, terminalId);
    if (typeof data !== 'string' || data.length > MAX_WRITE_CHARS) {
      throw new AppError('Invalid terminal input', 400);
    }
    session.pty.write(data);
  }

  resize(clientId: unknown, terminalId: unknown, cols: unknown, rows: unknown): void {
    const session = this.owned(clientId, terminalId);
    try {
      session.pty.resize(clampInt(cols, DEFAULT_COLS, 1, 1000), clampInt(rows, DEFAULT_ROWS, 1, 1000));
    } catch {
      return;
    }
  }

  async kill(clientId: unknown, terminalId: unknown): Promise<void> {
    await this.killSession(this.owned(clientId, terminalId));
  }

  async killForeground(clientId: unknown, terminalId: unknown): Promise<boolean> {
    const session = this.owned(clientId, terminalId);
    if (!this.inspector.supported) return false;
    const { table } = await this.inspector.snapshot();
    const targets = collectDescendants(session.pty.pid, buildChildren(table)).reverse();
    this.inspector.terminate(targets);
    return targets.length > 0;
  }

  async dispose(): Promise<void> {
    this.orphanTimers.forEach((timer) => clearTimeout(timer));
    this.orphanTimers.clear();
    await Promise.all([...this.sessions.values()].map((s) => this.killSession(s)));
    this.listeners.clear();
    this.stopPollingIfIdle();
  }

  private owned(rawClientId: unknown, rawTerminalId: unknown): Session {
    const clientId = requireString(rawClientId, 'clientId');
    const terminalId = requireString(rawTerminalId, 'terminalId');
    const session = this.sessions.get(terminalId);
    if (!session || session.clientId !== clientId) throw new AppError('Terminal not found', 404);
    return session;
  }

  private detach(clientId: string, listener: TerminalListener): void {
    if (this.listeners.get(clientId) !== listener) return;
    this.listeners.delete(clientId);
    this.stopPollingIfIdle();
    const timer = setTimeout(() => {
      this.orphanTimers.delete(clientId);
      for (const session of this.sessions.values()) {
        if (session.clientId === clientId) void this.killSession(session);
      }
    }, ORPHAN_GRACE_MS);
    timer.unref();
    this.orphanTimers.set(clientId, timer);
  }

  private emit(session: Session, event: TerminalEvent): void {
    const listener = this.listeners.get(session.clientId);
    if (listener) {
      listener(event);
      return;
    }
    session.pending.push(event);
    session.pendingChars += event.type === 'data' ? event.data.length : 0;
    while (session.pendingChars > MAX_PENDING_CHARS && session.pending.length > 1) {
      const dropped = session.pending.shift();
      if (dropped?.type === 'data') session.pendingChars -= dropped.data.length;
    }
  }

  private emitInfo(session: Session, command: string, ports: number[], alive: boolean): void {
    const signature = JSON.stringify({ command, ports, alive });
    if (signature === session.signature) return;
    const listener = this.listeners.get(session.clientId);
    if (!listener) return;
    session.signature = signature;
    listener({
      type: 'process-info',
      terminalId: session.id,
      panelId: session.panelId,
      sessionId: session.sessionId,
      command,
      displayCommand: toDisplayCommand(command),
      ports,
      alive,
    });
  }

  private async killSession(session: Session): Promise<void> {
    if (!this.sessions.delete(session.id)) return;
    if (this.inspector.supported) {
      const { table } = await this.inspector.snapshot();
      this.inspector.terminate(collectDescendants(session.pty.pid, buildChildren(table)).reverse());
    }
    try {
      session.pty.kill();
    } catch {
      return;
    } finally {
      this.stopPollingIfIdle();
    }
  }

  private startPolling(): void {
    if (this.pollTimer || !this.inspector.supported) return;
    if (this.sessions.size === 0 || this.listeners.size === 0) return;
    this.pollTimer = setInterval(() => void this.poll(), POLL_INTERVAL_MS);
    this.pollTimer.unref();
  }

  private stopPollingIfIdle(): void {
    if (!this.pollTimer) return;
    if (this.sessions.size > 0 && this.listeners.size > 0) return;
    clearInterval(this.pollTimer);
    this.pollTimer = null;
  }

  private async poll(): Promise<void> {
    if (this.polling || this.sessions.size === 0 || this.listeners.size === 0) return;
    this.polling = true;
    try {
      const { table, listeningPorts } = await this.inspector.snapshot();
      const children = buildChildren(table);
      for (const session of this.sessions.values()) {
        const direct = children.get(session.pty.pid) ?? [];
        const foregroundPid = direct[direct.length - 1];
        const command = foregroundPid ? (table.get(foregroundPid)?.args ?? '') : '';
        const ports = [session.pty.pid, ...collectDescendants(session.pty.pid, children)].flatMap(
          (pid) => listeningPorts.get(pid) ?? [],
        );
        this.emitInfo(
          session,
          command,
          [...new Set(ports)].sort((a, b) => a - b),
          true,
        );
      }
    } finally {
      this.polling = false;
    }
  }
}