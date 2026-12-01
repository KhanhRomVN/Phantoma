import fs from 'fs/promises';
import path from 'path';
import type { TerminalHistoryStorePort } from '../../application/ports/terminal/terminal-history-store.port';

const fileName = (panelId: string): string => `${panelId.replace(/[^a-zA-Z0-9_-]/g, '_')}.txt`;

export class TerminalHistoryStoreAdapter implements TerminalHistoryStorePort {
  constructor(
    private readonly dir: string,
    private readonly legacyDirs: string[] = [],
  ) {}

  async load(panelId: string): Promise<string> {
    for (const dir of [this.dir, ...this.legacyDirs]) {
      try {
        return await fs.readFile(path.join(dir, fileName(panelId)), 'utf8');
      } catch {
        continue;
      }
    }
    return '';
  }

  async save(panelId: string, data: string): Promise<void> {
    await fs.mkdir(this.dir, { recursive: true });
    await fs.writeFile(path.join(this.dir, fileName(panelId)), data);
  }

  async remove(panelId: string): Promise<void> {
    await Promise.all(
      [this.dir, ...this.legacyDirs].map((dir) => fs.rm(path.join(dir, fileName(panelId)), { force: true })),
    );
  }
}