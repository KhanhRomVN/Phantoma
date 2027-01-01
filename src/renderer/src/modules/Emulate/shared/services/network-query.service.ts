import { getEmulateServiceUrl } from '@renderer/api/emulate.api';
import type { NetworkRequest } from '../../features/network/types/inspector.types';

let activeTargetId = '';

export const setActiveNetworkTarget = (targetId: string): void => {
  activeTargetId = targetId;
};

export async function queryRequests(
  filter?: object,
  search?: string,
): Promise<{ items: NetworkRequest[]; totalMatched: number; totalCount: number }> {
  const params = new URLSearchParams({ targetId: activeTargetId, limit: '1000' });
  if (filter) params.set('filter', JSON.stringify(filter));
  if (search) params.set('search', search);
  const res = await fetch(`${await getEmulateServiceUrl()}/api/v1/network/requests?${params}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
