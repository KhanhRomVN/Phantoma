import { ElectronAPI } from '@electron-toolkit/preload';
import { conversationAPI } from './api';

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
interface API {
  conversation: typeof conversationAPI;
  invoke(channel: string, ...args: any[]): Promise<any>;
  send(channel: string, ...args: any[]): void;
  on(channel: string, func: (...args: any[]) => void): (...args: any[]) => void;
  off(channel: string, func: (...args: any[]) => void): void;
  runtime: {
    getPorts(): Promise<{ server: number; emulate: number; profile: number }>;
    startService(name: string): Promise<string>;
    getServices(): Promise<Record<string, string>>;
    startProxy(): Promise<{ server: number; emulate: number; profile: number; proxy?: number }>;
    startEmulate(): Promise<{ server: number; emulate: number; profile: number }>;
    startProfile(): Promise<{ server: number; emulate: number; profile: number }>;
    startCode(): Promise<{ server: number; emulate: number; profile: number; code?: number }>;
    startKitsu(): Promise<{ baseUrl: string; token: string }>;
    startRecon(): Promise<{ server: number; emulate: number; profile: number; recon?: number }>;
    getChromeDefaultDir(): Promise<string>;

  };

}
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
interface ElectronIpcRenderer {}

declare global {
  interface Window {
    electron: ElectronAPI & {
      ipcRenderer: ElectronIpcRenderer;
    };
    api: API;
    electronAPI: API;
  }
}
