/**
 * ------------------------------------------------------------------
 * Terminal Handlers
 * ------------------------------------------------------------------
 * Adapter mỏng cho run_command: spawn/write/kill PTY và nhận event
 * data/exit từ Terminal runtime của Code server.
 *
 * Main handlers:
 * - TerminalIpc           : Wrapper quanh terminalClient (spawn/write/kill/events)
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Services ──
import { terminalClient } from '../../../shared/services/terminal.service';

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
  public isAvailable(): boolean {
    return terminalClient.isAvailable();
  }

  public spawn(terminalId: string, cwd?: string): Promise<unknown> {
    if (!cwd) return Promise.reject(new Error('cwd is required to run a command'));
    return terminalClient.spawn({ terminalId, cwd });
  }

  public write(terminalId: string, data: string): void {
    terminalClient.write(terminalId, data);
  }

  public kill(terminalId: string): void {
    void terminalClient.kill(terminalId);
  }

  public onData(listener: (payload: TerminalDataPayload) => void): () => void {
    return terminalClient.onData(listener);
  }

  public onExit(listener: (payload: TerminalExitPayload) => void): () => void {
    return terminalClient.onExit(listener);
  }
}