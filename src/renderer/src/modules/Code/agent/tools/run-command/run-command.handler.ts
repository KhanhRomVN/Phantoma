/**
 * ------------------------------------------------------------------
 * Terminal Handlers
 * ------------------------------------------------------------------
 * IPC message handlers for terminal operations within the Code module.
 * Adapted from Zen's TerminalManager — spawns processes and emits
 * events to the BottomPanel/Terminal component.
 *
 * Main handlers:
 * - TerminalIpc           : Wrapper around terminal:* IPC (spawn/write/kill/events)
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──

// ─── Interfaces ─────────────────────────────────────────────────────────

export interface TerminalDataPayload {
  terminalId: string;
  data: string;
}

export interface TerminalExitPayload {
  terminalId: string;
  exitCode?: number;
}

// ─── TerminalIpc ────────────────────────────────────────────────────────

export class TerminalIpc {
  private get api(): any {
    return (window as any).api;
  }

  public isAvailable(): boolean {
    return !!(this.api?.invoke && this.api?.on);
  }

  public spawn(terminalId: string, cwd?: string): Promise<unknown> {
    return this.api.invoke('terminal:spawn', { terminalId, cwd });
  }

  public write(terminalId: string, data: string): void {
    this.api?.send?.('terminal:write', { terminalId, data });
  }

  public kill(terminalId: string): void {
    Promise.resolve(this.api.invoke('terminal:kill', terminalId)).catch(() => {});
  }

  public onData(listener: (payload: TerminalDataPayload) => void): () => void {
    return this.api.on('terminal:data', (_event: unknown, payload: TerminalDataPayload) =>
      listener(payload),
    );
  }

  public onExit(listener: (payload: TerminalExitPayload) => void): () => void {
    return this.api.on('terminal:exit', (_event: unknown, payload: TerminalExitPayload) =>
      listener(payload),
    );
  }
}