export interface DebugTaskSpec {
  command: string;
  cwd: string;
  env: Record<string, string>;
  ready: RegExp | null;
}

export interface DebugProcessResult {
  ok: boolean;
  error?: string;
}

export interface DebugTaskRun {
  result: Promise<DebugProcessResult>;
  cancel(): void;
}

export interface DebugProcessPort {
  runTask(spec: DebugTaskSpec, onOutput: (text: string) => void): DebugTaskRun;
  spawnDetached(
    command: string,
    args: string[],
    cwd: string | undefined,
    env: Record<string, string | null>,
  ): Promise<DebugProcessResult>;
  killAll(): void;
}