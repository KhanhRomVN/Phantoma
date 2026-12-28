import { ipcService } from '@renderer/services/ipc.service';
/**
 * NavigateHandler — Xử lý tool navigate
 * Gọi IPC browser:navigate và format kết quả.
 */

export class NavigateHandler {
  public async handle(
    targetId: string,
    url: string,
    tabId?: string,
    waitUntil?: 'domcontentloaded' | 'load' | 'networkidle',
    timeoutMs?: number,
  ): Promise<{ success: boolean; data?: any; error?: string }> {
    try {
      const result = await ipcService.invoke('browser:navigate', {
        targetId,
        url,
        tabId,
        waitUntil,
        timeoutMs,
      });

      if (!result.success) {
        return { success: false, error: result.error || 'Failed to navigate' };
      }

      const text = [
        `[navigate] Navigation complete`,
        `url: ${url}`,
        `status: ${result.data?.status || 'loaded'}`,
      ].join('\n');

      return { success: true, data: { output: text } };
    } catch (error: any) {
      return { success: false, error: error.message || 'Failed to navigate' };
    }
  }
}