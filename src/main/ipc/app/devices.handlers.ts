/**
 * ------------------------------------------------------------------
 * Devices IPC Handlers
 * ------------------------------------------------------------------
 * - devices:scan-tailscale → quét tailnet qua Tailscale CLI.
 * ------------------------------------------------------------------
 */

import { BrowserWindow, ipcMain } from 'electron';
import { scanTailscale } from '../../services/tailscale-scanner';
import { scanZeroTier } from '../../services/zerotier-scanner';
import { setClientSeenListener, startStatsServer } from '../../services/stats-server';
import { confirmPairing, rejectPairing, startPairing, stopPairing } from '../../services/pairing';
import { getPorts } from '../../services/server-spawner';
import { removePaired } from '../../services/paired-devices';


export function setupDevicesHandlers(): void {
  const statsPort = startStatsServer();
  statsPort.catch(() => undefined);
  setClientSeenListener((client) => {
    BrowserWindow.getAllWindows().forEach((w) => {
      if (!w.isDestroyed()) w.webContents.send('devices:client-seen', client);
    });
  });
  ipcMain.handle('devices:scan-tailscale', () => scanTailscale());
  ipcMain.handle('devices:scan-zerotier', (_event, sudoPassword?: string) => scanZeroTier(sudoPassword));
  const broadcast = (channel: string, payload?: unknown): void =>
    BrowserWindow.getAllWindows().forEach((w) => {
      if (!w.isDestroyed()) w.webContents.send(channel, payload);
    });
  ipcMain.handle('devices:pair-start', async () =>
    startPairing(await statsPort, {
      onPending: (device, host) => broadcast('devices:pair-pending', { device, host }),
      onPaired: (device) => broadcast('devices:paired', device),
      onRejected: () => broadcast('devices:pair-rejected'),
    }),
  );
  ipcMain.handle('devices:services', async (): Promise<{ service: string; port: number }[]> => {
    try {
      const res = await fetch(`http://127.0.0.1:${getPorts().server}/api/v1/gateway/services`, {
        signal: AbortSignal.timeout(3000),
      });
      const body = (await res.json()) as { success?: boolean; data?: { service: string; port: number }[] };
      return body.success && Array.isArray(body.data) ? body.data : [];
    } catch {
      return [];
    }
  });
  ipcMain.handle('devices:unpair', (_event, deviceId: string) => removePaired(deviceId));
  ipcMain.handle('devices:pair-stop', () => stopPairing());
  ipcMain.handle('devices:pair-confirm', () => confirmPairing());
  ipcMain.handle('devices:pair-reject', () => rejectPairing());
}