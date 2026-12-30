import { useCallback, useEffect, useRef } from 'react';

import { getEmulateServiceUrl } from '../../../shared/emulate.api';
import { setActiveNetworkTarget } from '../../../shared/services/network-query.service';
import { useNetworkStore } from '../stores/network.store';
import type { NetworkRequest } from '../types/inspector.types';

const requestsUrl = async (targetId?: string, query = '') =>
  `${await getEmulateServiceUrl()}/api/v1/network/requests?targetId=${encodeURIComponent(targetId ?? '')}${query}`;

export function useNetworkRequests({ targetId }: { targetId?: string } = {}) {
  const totalCount = useNetworkStore((s) => s.totalWorkerCount);
  const loadingRef = useRef(false);
  const previousTargetRef = useRef<string | undefined>(undefined);

  const loadMore = useCallback(async (offset: number, limit = 100) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      const res = await fetch(await requestsUrl(targetId, `&offset=${offset}&limit=${limit}`));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { items, totalCount: total } = await res.json();
      const store = useNetworkStore.getState();
      store.appendWindow(items.filter((r: NetworkRequest) => !store.requestIndex.has(r.id)));
      store.setWorkerCounts(total, null);
    } catch (error) {
      console.error('[Network] Failed to load requests', error);
    } finally {
      loadingRef.current = false;
    }
  }, [targetId]);

  const addRequest = useCallback((request: NetworkRequest & { targetId?: string }) => {
    if (request.targetId && request.targetId !== targetId) return;
    const store = useNetworkStore.getState();
    if (store.requestIndex.has(request.id)) return;
    store.prependRequest(request);
    store.setWorkerCounts(store.totalWorkerCount + 1, null);
  }, [targetId]);

  const updateRequest = useCallback((id: string, updates: Partial<NetworkRequest>) => {
    useNetworkStore.getState().updateRequests([{ id, updates }]);
  }, []);

  const clearRequests = useCallback(async () => {
    useNetworkStore.getState().clearRequests();
    try {
      const res = await fetch(await requestsUrl(targetId), { method: 'DELETE' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (error) {
      console.error('[Network] Failed to clear requests', error);
    }
  }, [targetId]);

  useEffect(() => {
    if (!targetId) return;
    setActiveNetworkTarget(targetId);
    const previous = previousTargetRef.current;
    previousTargetRef.current = targetId;
    if (previous && previous !== targetId) {
      useNetworkStore.getState().clearRequests();
      useNetworkStore.getState().clearAssets();
      loadingRef.current = false;
    }
    void loadMore(0);
  }, [targetId, loadMore]);

  return {
    addRequest,
    updateRequest,
    clearRequests,
    loadMore,
    hasMore: false,
    loading: false,
    totalCount,
  };
}