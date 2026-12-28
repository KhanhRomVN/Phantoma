import { ipcMain } from 'electron';
import { config } from '../../config';
import { BrowserForkService } from '../../services/browser/browser-fork.service';
import { logger } from '../../utils/logger';

export function setupBrowserForkHandlers(): void {
  const forks = new BrowserForkService(config.paths.dataDir);

  ipcMain.handle('browser-fork:forks', () => forks.list());
  ipcMain.handle('browser-fork:fork-path', (_e, id: string) => forks.findPath(id));
  ipcMain.handle('browser-fork:updates', (_e, force?: boolean) => forks.status(force));
  ipcMain.handle('browser-fork:install', (_e, id: string, version?: string) => forks.install(id, version));

  forks
    .autoInstallIfMissing()
    .catch((err) => logger.warn('[Browser] Auto-install failed:', err));
}
