import type { KitsuHostRequest, KitsuHostResponse } from '../../../kitsu-dependencies.types';

async function request<T>(method: KitsuHostRequest['method'], path: string, body?: unknown): Promise<T> {
  const res: KitsuHostResponse = await window.api.invoke('kitsu:request', { method, path: `/api/v1${path}`, body });
  const payload = res.body as { data?: T; error?: { message: string } };
  if (res.status >= 400) throw new Error(payload.error?.message ?? `Kitsu API ${res.status}`);
  return payload.data as T;
}

export const kitsuApi = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
};