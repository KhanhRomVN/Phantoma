/**
 * ------------------------------------------------------------------
 * Recon API
 * ------------------------------------------------------------------
 * Nơi duy nhất gọi API của {mod} server: type, HTTP/WebSocket client
 * và ReconApi (mỗi hàm là một endpoint, gom theo nhóm).
 * ------------------------------------------------------------------
 */
import { resolveServiceBaseUrl } from '@renderer/utils/resolve-service-base-url';

export const getReconServiceUrl = (): Promise<string> => resolveServiceBaseUrl('recon');

export const reconApi = {
  targets: async (route: string, method = 'GET', body?: unknown): Promise<any> => {
    const response = await fetch(`${await getReconServiceUrl()}/api/targets${route}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    return response.json();
  },
};
