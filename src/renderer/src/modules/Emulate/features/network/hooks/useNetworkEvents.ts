import { useEffect, useRef, useCallback } from 'react';

import { wsBus } from '../../../shared/services/runtime-ws-bridge';
import { useWebSocketStore } from '../stores/websocket.store';
import type { CdpScriptUnpackedData, NetworkRequest } from '../types/network.types';
import { useNetworkRequests } from './useNetworkRequests';

export function useNetworkEvents({
  targetId = '',
  onError,
}: { targetId?: string; onError?: (error: unknown) => void } = {}) {
  const { addRequest, updateRequest, clearRequests, loadMore, totalCount } = useNetworkRequests({
    targetId,
  });
  const unpackedScriptsRef = useRef<Map<string, CdpScriptUnpackedData>>(new Map());

  // ── WebSocket event handlers (từ ProxyServer qua IPC) ──
  const handleWsConnect = useCallback(
    (_event: any, data: any) => {
      try {
        if (!data?.id || !data?.url) return;
        const protocol = typeof data.url === 'string' && data.url.startsWith('wss') ? 'wss' : 'ws';
        useWebSocketStore.getState().addConnection({
          id: data.id,
          url: data.url,
          host: data.host || '',
          path: data.path || '',
          protocol,
          status: 'connecting',
          openedAt: data.startTime || Date.now(),
          requestHeaders: data.requestHeaders,
          responseHeaders: data.responseHeaders,
          frames: [],
        });
      } catch (error) {
        console.error('[DEBUG|NetworkEvents] ws:connect handler failed', error);
        onError?.(error);
      }
    },
    [onError],
  );

  const handleWsMessage = useCallback(
    (_event: any, data: any) => {
      try {
        if (!data?.connectionId || !data?.id) return;
        const direction = data.direction === 'client' ? 'send' : 'receive';
        const opcode = data.dataType === 'binary' ? 'binary' : 'text';
        useWebSocketStore.getState().addFrame(data.connectionId, {
          id: data.id,
          connectionId: data.connectionId,
          direction,
          opcode,
          payload: data.data || '',
          size: data.size || 0,
          timestamp: data.timestamp || Date.now(),
        });
      } catch (error) {
        console.error('[DEBUG|NetworkEvents] ws:message handler failed', error);
        onError?.(error);
      }
    },
    [onError],
  );

  const handleWsUpdate = useCallback(
    (_event: any, data: any) => {
      try {
        if (!data?.id) return;
        const updates: Partial<{
          status: 'connecting' | 'open' | 'closed' | 'error';
          responseHeaders: Record<string, string>;
        }> = {};
        if (data.status === 'connected') updates.status = 'open';
        else if (data.status === 'connecting') updates.status = 'connecting';
        else if (data.status === 'closed') updates.status = 'closed';
        else if (data.status === 'error') updates.status = 'error';
        if (data.responseHeaders) updates.responseHeaders = data.responseHeaders;
        if (Object.keys(updates).length > 0) {
          useWebSocketStore.getState().updateConnection(data.id, updates);
        }
      } catch (error) {
        console.error('[DEBUG|NetworkEvents] ws:update handler failed', error);
        onError?.(error);
      }
    },
    [onError],
  );

  const handleWsClose = useCallback(
    (_event: any, data: any) => {
      try {
        if (!data?.id) return;
        useWebSocketStore.getState().updateConnection(data.id, {
          status: 'closed',
          closedAt: data.endTime || Date.now(),
        });
      } catch (error) {
        console.error('[DEBUG|NetworkEvents] ws:close handler failed', error);
        onError?.(error);
      }
    },
    [onError],
  );

  useEffect(() => {
    if (!targetId) return;
    const unsubscribes = [
      wsBus.on('net:request', (_e, d) => addRequest(d as NetworkRequest)),
      wsBus.on('net:update', (_e, d) => {
        const { id, updates } = d as { id: string; updates: Partial<NetworkRequest> };
        updateRequest(id, updates);
      }),
      wsBus.on('ws:connect', handleWsConnect),
      wsBus.on('ws:message', handleWsMessage),
      wsBus.on('ws:update', handleWsUpdate),
      wsBus.on('ws:close', handleWsClose),
    ];
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, [targetId, addRequest, updateRequest, handleWsConnect, handleWsMessage, handleWsUpdate, handleWsClose]);

  return { clearRequests, loadMore, totalCount, unpackedScripts: unpackedScriptsRef.current };
}

export default useNetworkEvents;
