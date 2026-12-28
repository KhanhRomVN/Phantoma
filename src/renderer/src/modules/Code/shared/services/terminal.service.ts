/**
 * ------------------------------------------------------------------
 * Terminal Client
 * ------------------------------------------------------------------
 * Giao tiếp với Terminal runtime của Code server: HTTP cho
 * create/kill/history, một WebSocket dùng chung cho data/resize và
 * process-info. Tự reconnect với backoff khi còn terminal đang mở.
 *
 * Main constants:
 * - terminalClient : spawn/write/resize/kill/history + subscribe events
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
// ── Services ──
import { codeHttp } from '@renderer/modules/Code/code.api';
import { createCodeSocket } from '@renderer/modules/Code/code.api';

// ─── Types ───────────────────────────────────────────────────────────────────
export interface TerminalDataEvent {
  terminalId: string;
  data: string;
}

export interface TerminalExitEvent {
  terminalId: string;
  exitCode?: number;
  signal?: number;
}

export interface TerminalProcessInfoEvent {
  terminalId: string;
  panelId?: string;
  sessionId?: string;
  command: string;
  displayCommand?: string;
  ports: number[];
  alive: boolean;
}

export interface TerminalSpawnInput {
  terminalId: string;
  cwd: string;
  panelId?: string;
  sessionId?: string;
  cols?: number;
  rows?: number;
}

type Listener<T> = (event: T) => void;

// ─── Constants ───────────────────────────────────────────────────────────────
const MAX_BACKOFF_MS = 15000;
const clientId = crypto.randomUUID();
const dataListeners = new Set<Listener<TerminalDataEvent>>();
const exitListeners = new Set<Listener<TerminalExitEvent>>();
const infoListeners = new Set<Listener<TerminalProcessInfoEvent>>();
const activeTerminals = new Set<string>();

let socket: WebSocket | null = null;
let connecting: Promise<void> | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let attempt = 0;

// ─── Functions ───────────────────────────────────────────────────────────────
function emit<T>(listeners: Set<Listener<T>>, event: T): void {
  listeners.forEach((listener) => {
    try {
      listener(event);
    } catch (err) {
      console.error('[terminalClient] Listener error:', err);
    }
  });
}

function dispatch(msg: any): void {
  if (msg.type === 'data') emit(dataListeners, { terminalId: msg.terminalId, data: msg.data });
  else if (msg.type === 'exit') {
    activeTerminals.delete(msg.terminalId);
    emit(exitListeners, { terminalId: msg.terminalId, exitCode: msg.exitCode, signal: msg.signal });
  } else if (msg.type === 'process-info') emit(infoListeners, msg as TerminalProcessInfoEvent);
  else if (msg.type === 'error') console.error('[terminalClient] Server error:', msg.message);
}

function scheduleReconnect(): void {
  if (reconnectTimer || activeTerminals.size === 0) return;
  const delay = Math.min(500 * 2 ** attempt, MAX_BACKOFF_MS);
  attempt++;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    ensureConnected().catch(scheduleReconnect);
  }, delay);
}

async function openSocket(): Promise<void> {
  const { ticket } = await codeHttp.send<{ ticket: string }>('POST', '/terminal/tickets', {
    clientId,
  });
  const ws = await createCodeSocket(`/api/v1/terminal/ws?ticket=${encodeURIComponent(ticket)}`);
  await new Promise<void>((resolve, reject) => {
    let ready = false;
    ws.onmessage = (e) => {
      let msg: any;
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }
      if (msg.type === 'ready') {
        ready = true;
        socket = ws;
        attempt = 0;
        resolve();
        return;
      }
      dispatch(msg);
    };
    ws.onerror = () => {
      if (!ready) reject(new Error('Terminal connection failed'));
    };
    ws.onclose = () => {
      if (socket === ws) socket = null;
      if (!ready) reject(new Error('Terminal connection closed'));
      scheduleReconnect();
    };
  });
}

function ensureConnected(): Promise<void> {
  if (socket?.readyState === WebSocket.OPEN) return Promise.resolve();
  connecting ??= openSocket().finally(() => {
    connecting = null;
  });
  return connecting;
}

function send(message: Record<string, unknown>): void {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}

function subscribe<T>(listeners: Set<Listener<T>>, listener: Listener<T>): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const enc = encodeURIComponent;

// ─── Constants ───────────────────────────────────────────────────────────────
export const terminalClient = {
  isAvailable: (): boolean => typeof WebSocket !== 'undefined',

  spawn: async (
    input: TerminalSpawnInput,
  ): Promise<{ terminalId: string; pid: number; shell: string }> => {
    await ensureConnected();
    const info = await codeHttp.send<{ terminalId: string; pid: number; shell: string }>(
      'POST',
      '/terminal/sessions',
      { clientId, ...input },
    );
    activeTerminals.add(info.terminalId);
    return info;
  },

  write: (terminalId: string, data: string): void => send({ type: 'write', terminalId, data }),

  resize: (terminalId: string, cols: number, rows: number): void =>
    send({ type: 'resize', terminalId, cols, rows }),

  kill: async (terminalId: string): Promise<void> => {
    activeTerminals.delete(terminalId);
    await codeHttp
      .send('DELETE', `/terminal/sessions/${enc(terminalId)}?clientId=${enc(clientId)}`)
      .catch(() => undefined);
  },

  killForeground: (terminalId: string): Promise<boolean> =>
    codeHttp.send<boolean>('POST', `/terminal/sessions/${enc(terminalId)}/kill-foreground`, {
      clientId,
    }),

  history: {
    load: (panelId: string): Promise<string> =>
      codeHttp.send<string>('GET', `/terminal/history/${enc(panelId)}`).catch(() => ''),
    save: (panelId: string, data: string): void => {
      codeHttp.send('PUT', `/terminal/history/${enc(panelId)}`, { data }).catch(() => undefined);
    },
    remove: (panelId: string): void => {
      codeHttp.send('DELETE', `/terminal/history/${enc(panelId)}`).catch(() => undefined);
    },
  },

  onData: (listener: Listener<TerminalDataEvent>): (() => void) =>
    subscribe(dataListeners, listener),
  onExit: (listener: Listener<TerminalExitEvent>): (() => void) =>
    subscribe(exitListeners, listener),
  onProcessInfo: (listener: Listener<TerminalProcessInfoEvent>): (() => void) =>
    subscribe(infoListeners, listener),
};
