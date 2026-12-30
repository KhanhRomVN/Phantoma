import { useEffect, useRef, useState } from 'react';

import { queryRequests } from '../../../shared/services/network-query.service';
import { useNetworkStore } from '../stores/network.store';
import type { InspectorFilter } from '../types/filter.types';
import type { NetworkRequest } from '../types/inspector.types';

const REFRESH_MS = 500;

// Shows at most the 1000 newest matches; add offset paging here if more are needed.
export function useServerFilteredRequests(filter?: InspectorFilter, search?: string) {
  const storeRequests = useNetworkStore((s) => s.requests);
  const [items, setItems] = useState<NetworkRequest[]>([]);
  const lastRunRef = useRef(0);

  useEffect(() => {
    let stale = false;
    const delay = Math.max(0, REFRESH_MS - (Date.now() - lastRunRef.current));
    const timer = setTimeout(async () => {
      lastRunRef.current = Date.now();
      try {
        const result = await queryRequests(filter, search);
        if (!stale) setItems(result.items);
      } catch (error) {
        console.error('[Network] Failed to filter requests', error);
      }
    }, delay);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [storeRequests, filter, search]);

  return items;
}
