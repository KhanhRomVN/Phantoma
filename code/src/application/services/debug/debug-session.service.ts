import { AppError } from '../../errors/app.error';
import type { DapSocket, DebugAdapterHandle, DebugAdapterPort, DapSocketPort } from '../../ports/debug/debug-adapter.port';
import type { DebugProcessPort, DebugProcessResult, DebugTaskRun } from '../../ports/debug/debug-process.port';
import type { PathAccessPort } from '../../ports/path-access.port';
import { requireString } from '../../validation/validation';
import type { DebugTaskService } from './debug-task.service';
import type { LaunchConfigService } from './launch-config.service';

export type DebugEvent =
  | { type: 'message'; sessionId: string; message: unknown }
  | { type: 'output'; sessionId: string; text: string }
  | { type: 'exit'; sessionId: string };

export type DebugListener = (event: DebugEvent) => void;

interface ClientState {
  adapter: DebugAdapterHandle | null;
  starting: Promise<DebugProcessResult> | null;
  sockets: Map<string, DapSocket>;
  tasks: Set<DebugTaskRun>;
}

const ORPHAN_GRACE_MS = 10000;
const ADAPTER_IDLE_KILL_MS = 500;
const MAX_SOCKETS_PER_CLIENT = 16;
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

const errorMessage = (err: unknown): string => (err instanceof Error ? err.message : String(err));

export class DebugSessionService {
  private readonly clients = new Map<string, ClientState>();
  private readonly listeners = new Map<string, DebugListener>();
  private readonly orphanTimers = new Map<string, NodeJS.Timeout>();

  constructor(
    private readonly adapterPort: DebugAdapterPort,
    private readonly socketPort: DapSocketPort,
    private readonly processes: DebugProcessPort,
    private readonly tasks: DebugTaskService,
    private readonly config: LaunchConfigService,
    private readonly pathAccess: PathAccessPort,
  ) {}

  attach(rawClientId: unknown, listener: DebugListener): () => void {
    const clientId = requireString(rawClientId, 'clientId');
    const timer = this.orphanTimers.get(clientId);
    if (timer) {
      clearTimeout(timer);
      this.orphanTimers.delete(clientId);
    }
    this.listeners.set(clientId, listener);
    return () => this.detach(clientId, listener);
  }

  async runTask(
    rawClientId: unknown,
    rawRoot: unknown,
    rawLabel: unknown,
    logFile: unknown,
  ): Promise<DebugProcessResult> {
    const clientId = requireString(rawClientId, 'clientId');
    const root = this.config.resolveRoot(rawRoot);
    const label = requireString(rawLabel, 'label');
    const state = this.state(clientId);
    const run = await this.tasks.start(
      root,
      label,
      typeof logFile === 'string' ? logFile : undefined,
      (text) => this.emit(clientId, { type: 'output', sessionId: 'task', text }),
    );
    state.tasks.add(run);
    try {
      return await run.result;
    } finally {
      state.tasks.delete(run);
    }
  }

  async launchAdapter(rawClientId: unknown): Promise<DebugProcessResult> {
    const clientId = requireString(rawClientId, 'clientId');
    const state = this.state(clientId);
    if (state.adapter) return { ok: true };
    state.starting ??= this.startAdapter(clientId, state).finally(() => {
      state.starting = null;
    });
    return state.starting;
  }

  async connect(rawClientId: unknown, rawSessionId: unknown): Promise<DebugProcessResult> {
    const clientId = requireString(rawClientId, 'clientId');
    const sessionId = this.sessionId(rawSessionId);
    const state = this.state(clientId);
    const adapter = state.adapter;
    if (!adapter) return { ok: false, error: 'Debug adapter is not running' };
    this.closeSocket(state, sessionId);
    if (state.sockets.size >= MAX_SOCKETS_PER_CLIENT) {
      return { ok: false, error: 'Too many debug sessions' };
    }
    try {
      const socket: DapSocket = await this.socketPort.connect(adapter.port, {
        onMessage: (message) => this.emit(clientId, { type: 'message', sessionId, message }),
        onClose: () => {
          if (state.sockets.get(sessionId) !== socket) return;
          state.sockets.delete(sessionId);
          this.emit(clientId, { type: 'exit', sessionId });
          this.stopAdapterIfIdle(state);
        },
      });
      state.sockets.set(sessionId, socket);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  }

  send(rawClientId: unknown, rawSessionId: unknown, message: unknown): boolean {
    const state = this.clients.get(requireString(rawClientId, 'clientId'));
    return state?.sockets.get(this.sessionId(rawSessionId))?.send(message) ?? false;
  }

  stop(rawClientId: unknown, rawSessionId: unknown): void {
    const state = this.clients.get(requireString(rawClientId, 'clientId'));
    if (state) this.closeSocket(state, this.sessionId(rawSessionId));
  }

  stopAdapter(rawClientId: unknown): void {
    const state = this.clients.get(requireString(rawClientId, 'clientId'));
    if (state) this.stopAll(state);
  }

  async spawn(
    rawClientId: unknown,
    input: { command: unknown; args: unknown; cwd: unknown; env: unknown },
  ): Promise<DebugProcessResult> {
    requireString(rawClientId, 'clientId');
    const command = requireString(input.command, 'command');
    const args = Array.isArray(input.args) ? input.args.map(String) : [];
    // ASSUMED: launchVSCode chạy binary do launch config chỉ định, chỉ ràng buộc cwd trong project — upgrade path: allowlist runtimeExecutable
    const cwd =
      input.cwd === undefined || input.cwd === null
        ? undefined
        : this.pathAccess.safePath(input.cwd, 'cwd', { withinProject: true });
    const env: Record<string, string | null> = {};
    for (const [key, value] of Object.entries((input.env ?? {}) as Record<string, unknown>)) {
      env[key] = value === null ? null : String(value);
    }
    return this.processes.spawnDetached(command, args, cwd, env);
  }

  dispose(): void {
    this.orphanTimers.forEach((timer) => clearTimeout(timer));
    this.orphanTimers.clear();
    this.clients.forEach((state) => this.stopAll(state));
    this.clients.clear();
    this.listeners.clear();
    this.processes.killAll();
  }

  private async startAdapter(clientId: string, state: ClientState): Promise<DebugProcessResult> {
    try {
      const handle = await this.adapterPort.start((text) =>
        this.emit(clientId, { type: 'output', sessionId: 'adapter', text }),
      );
      state.adapter = handle;
      handle.onExit(() => {
        if (state.adapter === handle) state.adapter = null;
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  }

  private state(clientId: string): ClientState {
    let state = this.clients.get(clientId);
    if (!state) {
      state = { adapter: null, starting: null, sockets: new Map(), tasks: new Set() };
      this.clients.set(clientId, state);
    }
    return state;
  }

  private sessionId(raw: unknown): string {
    const id = requireString(raw, 'sessionId');
    if (!SESSION_ID_PATTERN.test(id)) throw new AppError('Invalid session id', 400);
    return id;
  }

  private emit(clientId: string, event: DebugEvent): void {
    this.listeners.get(clientId)?.(event);
  }

  private closeSocket(state: ClientState, sessionId: string): void {
    const socket = state.sockets.get(sessionId);
    if (!socket) return;
    state.sockets.delete(sessionId);
    socket.close();
  }

  private stopAll(state: ClientState): void {
    for (const sessionId of [...state.sockets.keys()]) this.closeSocket(state, sessionId);
    state.tasks.forEach((run) => run.cancel());
    state.tasks.clear();
    const adapter = state.adapter;
    state.adapter = null;
    adapter?.stop();
  }

  private stopAdapterIfIdle(state: ClientState): void {
    const timer = setTimeout(() => {
      if (state.sockets.size > 0) return;
      const adapter = state.adapter;
      state.adapter = null;
      adapter?.stop();
    }, ADAPTER_IDLE_KILL_MS);
    timer.unref();
  }

  private detach(clientId: string, listener: DebugListener): void {
    if (this.listeners.get(clientId) !== listener) return;
    this.listeners.delete(clientId);
    const timer = setTimeout(() => {
      this.orphanTimers.delete(clientId);
      const state = this.clients.get(clientId);
      if (state) this.stopAll(state);
      this.clients.delete(clientId);
    }, ORPHAN_GRACE_MS);
    timer.unref();
    this.orphanTimers.set(clientId, timer);
  }
}