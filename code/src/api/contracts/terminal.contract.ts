import type { TerminalEvent } from '../../application/services/terminal/terminal-session.service';

export const TERMINAL_WS_PATH = '/api/v1/terminal/ws';
export const TERMINAL_WS_MAX_PAYLOAD = 4 * 1024 * 1024;

export type TerminalClientMessage =
  | { type: 'write'; terminalId: string; data: string }
  | { type: 'resize'; terminalId: string; cols: number; rows: number };

export type TerminalServerMessage =
  | TerminalEvent
  | { type: 'ready' }
  | { type: 'error'; message: string };