import { getEmulateServiceUrl } from '@renderer/api/emulate.api';

export async function sendViaServer(
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string },
): Promise<{ status: number; headers: Record<string, string>; body: string }> {
  const res = await fetch(`${await getEmulateServiceUrl()}/api/v1/network/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, ...init }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
