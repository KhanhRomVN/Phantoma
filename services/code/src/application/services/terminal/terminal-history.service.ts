import { AppError } from '../../errors/app.error';
import type { TerminalHistoryStorePort } from '../../ports/terminal/terminal-history-store.port';
import { requireString } from '../../validation/validation';

const HISTORY_MAX_CHARS = 2 * 1024 * 1024;

export class TerminalHistoryService {
  private readonly deletedPanels = new Set<string>();

  constructor(private readonly store: TerminalHistoryStorePort) {}

  async load(rawPanelId: unknown): Promise<string> {
    const panelId = requireString(rawPanelId, 'panelId');
    return this.store.load(panelId).catch(() => '');
  }

  async save(rawPanelId: unknown, data: unknown): Promise<void> {
    const panelId = requireString(rawPanelId, 'panelId');
    if (typeof data !== 'string') throw new AppError('data must be a string', 400);
    if (data.length > HISTORY_MAX_CHARS || this.deletedPanels.has(panelId)) return;
    await this.store.save(panelId, data);
  }

  async remove(rawPanelId: unknown): Promise<void> {
    const panelId = requireString(rawPanelId, 'panelId');
    this.deletedPanels.add(panelId);
    await this.store.remove(panelId);
  }
}