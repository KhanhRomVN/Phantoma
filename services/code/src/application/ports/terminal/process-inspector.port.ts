export interface ProcessEntry {
  pid: number;
  ppid: number;
  args: string;
}

export interface ProcessSnapshot {
  table: Map<number, ProcessEntry>;
  listeningPorts: Map<number, number[]>;
}

export interface ProcessInspectorPort {
  readonly supported: boolean;
  snapshot(): Promise<ProcessSnapshot>;
  terminate(pids: number[]): void;
}