/**
 * ------------------------------------------------------------------
 * Debug Client
 * ------------------------------------------------------------------
 * Giao tiếp với Debug runtime của Code server: HTTP cho launch config,
 * task, adapter, session; một WebSocket dùng chung để chuyển message DAP
 * hai chiều (không tự reconnect: socket đứt thì mọi session đang mở
 * được báo `exit`).
 *
 * Main constants:
 * - debugClient : readLaunch/createLaunch/runTask/launchAdapter/connect/send/stop/spawn + subscribe events
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
// ── Services ──
import { codeHttp } from '@renderer/modules/Code/code.api';
import { createCodeSocket } from '@renderer/modules/Code/code.api';

// ─── Types ───────────────────────────────────────────────────────────────────
export interface DebugResult {
  ok: boolean;
  error?: string;
  path?: string;
}

export interface DebugLaunchResult {
  ok: boolean;
  exists: boolean;
  configurations: Array<{ name: string; type: string; request: string; [key: string]: unknown }>;
  version?: string;
  error?: string;
}

export interface DebugSpawnInput {
  command: string;
  args: string[];
  cwd?: string;
  env?: Record<string, string | null>;
}

type Listener<T> = (event: T) => void;

// ─── Constants ───────────────────────────────────────────────────────────────
const clientId = crypto.randomUUID();
const messageListeners = new Set<Listener<{ sessionId: string; message: any }>>();
const exitListeners = new Set<Listener<{ sessionId: string }>>();
const activeSessions = new Set<string>();

let socket: WebSocket | null = null;
let connecting: Promise<void> | null = null;

const enc = encodeURIComponent;

// ─── Functions ───────────────────────────────────────────────────────────────
function emit<T>(listeners: Set<Listener<T>>, event: T): void {
  listeners.forEach((listener) => {
    try {
      listener(event);
    } catch (err) {
      console.error('[debugClient] Listener error:', err);
    }
  });
}

function dispatch(msg: any): void {
  if (msg.type === 'message')
    emit(messageListeners, { sessionId: msg.sessionId, message: msg.message });
  else if (msg.type === 'exit') {
    activeSessions.delete(msg.sessionId);
    emit(exitListeners, { sessionId: msg.sessionId });
  } else if (msg.type === 'error') console.error('[debugClient] Server error:', msg.message);
}

async function openSocket(): Promise<void> {
  const { ticket } = await codeHttp.send<{ ticket: string }>('POST', '/debug/tickets', {
    clientId,
  });
  const ws = await createCodeSocket(`/api/v1/debug/ws?ticket=${enc(ticket)}`);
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
        resolve();
        return;
      }
      dispatch(msg);
    };
    ws.onerror = () => {
      if (!ready) reject(new Error('Debug connection failed'));
    };
    ws.onclose = () => {
      if (socket === ws) socket = null;
      if (!ready) reject(new Error('Debug connection closed'));
      const ended = [...activeSessions];
      activeSessions.clear();
      ended.forEach((sessionId) => emit(exitListeners, { sessionId }));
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

async function call(run: () => Promise<DebugResult>): Promise<DebugResult> {
  try {
    return await run();
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function subscribe<T>(listeners: Set<Listener<T>>, listener: Listener<T>): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// ─── Constants ───────────────────────────────────────────────────────────────
export const debugClient = {
  readLaunch: async (projectPath: string): Promise<DebugLaunchResult> => {
    try {
      return await codeHttp.send<DebugLaunchResult>(
        'GET',
        `/debug/launch?root=${enc(projectPath)}`,
      );
    } catch (err) {
      return {
        ok: false,
        exists: false,
        configurations: [],
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },

  createLaunch: (projectPath: string): Promise<DebugResult> =>
    call(() => codeHttp.send<DebugResult>('POST', '/debug/launch', { projectPath })),

  runTask: (projectPath: string, label: string, logFile?: string): Promise<DebugResult> =>
    call(async () => {
      await ensureConnected();
      return codeHttp.send<DebugResult>('POST', '/debug/tasks/run', {
        clientId,
        projectPath,
        label,
        logFile,
      });
    }),

  launchAdapter: (): Promise<DebugResult> =>
    call(async () => {
      await ensureConnected();
      return codeHttp.send<DebugResult>('POST', '/debug/adapter', { clientId });
    }),

  connect: (sessionId: string): Promise<DebugResult> =>
    call(async () => {
      await ensureConnected();
      const res = await codeHttp.send<DebugResult>('POST', `/debug/sessions/${enc(sessionId)}`, {
        clientId,
      });
      if (res.ok) activeSessions.add(sessionId);
      return res;
    }),

  send: (sessionId: string, message: unknown): boolean => {
    if (socket?.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify({ type: 'send', sessionId, message }));
    return true;
  },

  stop: async (sessionId: string): Promise<void> => {
    activeSessions.delete(sessionId);
    await codeHttp
      .send('DELETE', `/debug/sessions/${enc(sessionId)}?clientId=${enc(clientId)}`)
      .catch(() => undefined);
  },

  stopAdapter: async (): Promise<void> => {
    activeSessions.clear();
    await codeHttp.send('POST', '/debug/adapter/stop', { clientId }).catch(() => undefined);
  },

  spawn: (input: DebugSpawnInput): Promise<DebugResult> =>
    call(() => codeHttp.send<DebugResult>('POST', '/debug/spawn', { clientId, ...input })),

  onMessage: (listener: Listener<{ sessionId: string; message: any }>): (() => void) =>
    subscribe(messageListeners, listener),
  onExit: (listener: Listener<{ sessionId: string }>): (() => void) =>
    subscribe(exitListeners, listener),
};
