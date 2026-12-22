/**
 * ------------------------------------------------------------------
 * Paired Devices Store
 * ------------------------------------------------------------------
 * Lưu id các thiết bị đã ghép nối (ghi vào userData) để /stats biết
 * thiết bị gọi tới có được laptop này công nhận hay không.
 * ------------------------------------------------------------------
 */

import { app } from 'electron';
import fs from 'fs';
import path from 'path';

const file = (): string => path.join(app.getPath('userData'), 'paired-devices.json');

const load = (): string[] => {
  try {
    const raw = JSON.parse(fs.readFileSync(file(), 'utf8')) as unknown;
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

export function addPaired(deviceId: string): void {
  if (!deviceId) return;
  const ids = load();
  if (ids.includes(deviceId)) return;
  fs.writeFileSync(file(), JSON.stringify([...ids, deviceId]));
}

export function removePaired(deviceId: string): void {
  if (!deviceId) return;
  const ids = load();
  if (!ids.includes(deviceId)) return;
  fs.writeFileSync(file(), JSON.stringify(ids.filter((id) => id !== deviceId)));
}

export const isPaired = (deviceId: string): boolean => deviceId !== '' && load().includes(deviceId);