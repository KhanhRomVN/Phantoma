export interface DebugAdapterHandle {
  readonly port: number;
  stop(): void;
  onExit(listener: () => void): void;
}

export interface DebugAdapterPort {
  start(onOutput: (text: string) => void): Promise<DebugAdapterHandle>;
}

export interface DapSocket {
  send(message: unknown): boolean;
  close(): void;
}

export interface DapSocketListener {
  onMessage(message: unknown): void;
  onClose(): void;
}

export interface DapSocketPort {
  connect(port: number, listener: DapSocketListener): Promise<DapSocket>;
}