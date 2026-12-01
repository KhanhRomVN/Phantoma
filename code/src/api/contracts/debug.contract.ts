import type { DebugEvent } from '../../application/services/debug/debug-session.service';

export const DEBUG_WS_PATH = '/api/v1/debug/ws';
export const DEBUG_WS_MAX_PAYLOAD = 8 * 1024 * 1024;

export type DebugClientMessage = { type: 'send'; sessionId: string; message: unknown };

export type DebugServerMessage = DebugEvent | { type: 'ready' } | { type: 'error'; message: string };