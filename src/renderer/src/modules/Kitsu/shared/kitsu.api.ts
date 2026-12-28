/**
 * ------------------------------------------------------------------
 * Kitsu API
 * ------------------------------------------------------------------
 * Nơi duy nhất gọi API của Kitsu server, mỗi hàm là một endpoint.
 * ------------------------------------------------------------------
 */

import { ipcService } from '@renderer/services/ipc.service';
import { type KitsuHostRequest } from '@renderer/modules/Kitsu/kitsu-dependencies.types';
import { ApiService } from '@renderer/utils/http-client';

// ─── kitsu.api.ts ───
const client = new ApiService(
  async () => `${(await ipcService.runtime.startKitsu()).baseUrl}/api/v1`,
  async () => ({ Authorization: `Bearer ${(await ipcService.runtime.startKitsu()).token}` }),
  15000,
  true,
);

const request = <T>(method: KitsuHostRequest['method'], path: string, body?: unknown): Promise<T> =>
  client.send<T>(method, path, body);

export const kitsuApi = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
};
