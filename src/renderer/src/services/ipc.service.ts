/**
 * ------------------------------------------------------------------
 * IPC Service
 * ------------------------------------------------------------------
 * Điểm duy nhất để renderer gọi IPC qua window.api.
 *
 * Main constants:
 * - ipcService : invoke/send/on/off, runtime, dialog, fs, shell
 * ------------------------------------------------------------------
 */

export interface DirEntry {
  name: string;
  path: string;
  isDirectory: boolean;
}

type Listener = (...args: any[]) => void;

const api = () => (window as any).api;

export const ipcService = {
  invoke: (channel: string, ...args: any[]): Promise<any> => api().invoke(channel, ...args),
  send: (channel: string, ...args: any[]): void => api().send(channel, ...args),
  on: (channel: string, listener: Listener): (() => void) => api().on(channel, listener),
  off: (channel: string, listener: Listener): void => api().off(channel, listener),
  removeAllListeners: (channel: string): void => api().removeAllListeners(channel),
  get runtime(): Window['api']['runtime'] {
    return api().runtime;
  },
  // preload chưa expose `account` nên hiện luôn là undefined
  get account(): any {
    return api()?.account;
  },
  dialog: {
    selectPaths: (options: {
      kind: 'file' | 'folder';
      multiple?: boolean;
      [key: string]: unknown;
    }): Promise<any> => api().invoke('dialog:select-paths', options),
    showSave: (options: { defaultPath?: string; [key: string]: unknown }): Promise<any> =>
      api().invoke('dialog:show-save', options),
  },
  fs: {
    listDir: (dirPath: string): Promise<DirEntry[]> => api().invoke('fs:list-dir', dirPath),
    readFile: (filePath: string): Promise<string> => api().invoke('fs:read-file', filePath),
    readImage: (filePath: string): Promise<string | null> => api().invoke('fs:read-image', filePath),
    writeFile: (filePath: string, content: string): Promise<boolean> =>
      api().invoke('fs:write-file', filePath, content),
  },
  shell: {
    openPath: (target: string): Promise<any> => api().invoke('shell:open-path', target),
    openExternal: (url: string): Promise<any> => api().invoke('shell:open-external', url),
  },
};
