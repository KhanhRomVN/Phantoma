import { electronWidgetBridge, messageDispatcher } from './electron-widget-bridge.service';
export { messageDispatcher };

export const extensionService = {
  postMessage: (message: any): void => electronWidgetBridge.postMessage(message),
  addMessageListener: (listener: (event: MessageEvent) => void): void =>
    window.addEventListener('message', listener),
  removeMessageListener: (listener: (event: MessageEvent) => void): void =>
    window.removeEventListener('message', listener),
  getSystemInfo: (): Promise<any> => electronWidgetBridge.getSystemInfo(),
  getStorage: () => electronWidgetBridge.getStorage(),
  onEvent: (command: string, handler: (data: any) => void): (() => void) => {
    const listener = (event: MessageEvent) => {
      const data = event.data ?? {};
      if (data.command === command) handler(data);
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  },
};
