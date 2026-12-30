import { electronWidgetBridge, messageDispatcher } from './electron-widget-bridge.service';

// Adapter for hooks ported from the VS Code webview. Commands without an Electron handler are ignored by the bridge.
// Re-export messageDispatcher để ported code import cùng bề mặt với VSCode
// (bản VSCode export cả extensionService lẫn messageDispatcher từ cùng file).
export { messageDispatcher };

export const extensionService = {
  postMessage: (message: any): void => electronWidgetBridge.postMessage(message),
  addMessageListener: (listener: (event: MessageEvent) => void): void =>
    window.addEventListener('message', listener),
  removeMessageListener: (listener: (event: MessageEvent) => void): void =>
    window.removeEventListener('message', listener),
  // VSCode extension.service có getSystemInfo; electron bridge đã có sẵn IPC
  getSystemInfo: (): Promise<any> => electronWidgetBridge.getSystemInfo(),
  // VSCode extension.service có getStorage (window storage của webview);
  // electron bridge có cùng hình dạng {get,set,delete,list}
  getStorage: () => electronWidgetBridge.getStorage(),
  /**
   * Lắng nghe command từ host (theo tên command) — đối ứng
   * extensionService.onEvent(event, handler) của VSCode. Electron: message
   * đi qua window event; lọc theo data.command rồi trả về disposER.
   */
  onEvent: (command: string, handler: (data: any) => void): (() => void) => {
    const listener = (event: MessageEvent) => {
      const data = event.data ?? {};
      if (data.command === command) handler(data);
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  },
};