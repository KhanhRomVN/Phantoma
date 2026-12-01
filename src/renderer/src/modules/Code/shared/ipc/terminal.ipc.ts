/**
 * ------------------------------------------------------------------
 * Terminal IPC
 * ------------------------------------------------------------------
 * Giữ API cũ của terminalIpc nhưng chuyển sang terminalClient (Code
 * server) cho kill foreground, xóa lịch sử và process info.
 *
 * Main constants:
 * - terminalIpc : Tập hàm giao tiếp với terminal
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
// ── Services ──
import { terminalClient, type TerminalProcessInfoEvent } from '../services/terminal.client';

// ─── Constants ───────────────────────────────────────────────────────────────
export const terminalIpc = {
  killForeground: (terminalId: string): Promise<boolean> => terminalClient.killForeground(terminalId),
  historyDelete: (id: string): void => terminalClient.history.remove(id),
  onProcessInfo: (listener: (payload: TerminalProcessInfoEvent) => void): (() => void) =>
    terminalClient.onProcessInfo(listener),
};