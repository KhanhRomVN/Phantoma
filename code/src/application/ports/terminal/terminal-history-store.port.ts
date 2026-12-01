export interface TerminalHistoryStorePort {
  load(panelId: string): Promise<string>;
  save(panelId: string, data: string): Promise<void>;
  remove(panelId: string): Promise<void>;
}