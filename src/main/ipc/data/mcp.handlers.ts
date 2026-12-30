import fs from 'fs';
import path from 'path';
import { app, ipcMain } from 'electron';
import { logger } from '../../utils/logger';

export function setupMcpHandlers(): void {
  ipcMain.handle('mcp:list-installed', async () => {
    try {
      // ASSUMED: MCP đã cài nằm ở <userData>/mcp/servers/*.json (cùng cấu trúc bản VSCode)
      const dir = path.join(app.getPath('userData'), 'mcp', 'servers');
      if (!fs.existsSync(dir)) return { success: true, data: [] };
      const data = fs
        .readdirSync(dir)
        .filter((name) => name.endsWith('.json'))
        .map((name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')));
      return { success: true, data };
    } catch (error: any) {
      logger.error('[Mcp] list-installed failed:', error);
      return { success: false, error: error.message };
    }
  });
}
