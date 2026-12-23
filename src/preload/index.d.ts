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
    startEmulate(): Promise<{ server: number; emulate: number; profile: number }>;
    startProfile(): Promise<{ server: number; emulate: number; profile: number }>;
    startCode(): Promise<{ server: number; emulate: number; profile: number; code?: number }>;
    getChromeDefaultDir(): Promise<string>;
    getDeviceFingerprint(): Promise<{
      family: 'windows' | 'macos' | 'linux';
      os: string;
      browser: string;
      screen: string;
      gpu: string;
      cores: number;
      memory: number;
      lang: string;
      tz: string;
      cc: string;
    }>;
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
