export const STAGE_KEYS = ['normalize', 'ocr', 'clean', 'translate', 'typeset', 'export'] as const;
export type StageKey = (typeof STAGE_KEYS)[number];

export type StageStatus = 'todo' | 'running' | 'done' | 'failed' | 'stale' | 'skipped';

export interface StageState {
  status: StageStatus;
  progress: number;
  outputVersion: number;
}

export type StageStates = Record<StageKey, StageState>;

export function createStageStates(): StageStates {
  return Object.fromEntries(
    STAGE_KEYS.map((key) => [key, { status: 'todo', progress: 0, outputVersion: 0 }]),
  ) as StageStates;
}

// Trả về stage đầu tiên phía trước chưa xong, null nếu được phép chạy.
export function missingPrerequisite(states: StageStates, target: StageKey): StageKey | null {
  const before = STAGE_KEYS.slice(0, STAGE_KEYS.indexOf(target));
  return before.find((key) => states[key].status !== 'done' && states[key].status !== 'skipped') ?? null;
}

// Trả về bản sao: chỉ stage phía sau đã có output mới bị đánh dấu stale, output cũ giữ nguyên.
export function invalidateAfter(states: StageStates, changed: StageKey): StageStates {
  const next = { ...states };
  for (const key of STAGE_KEYS.slice(STAGE_KEYS.indexOf(changed) + 1)) {
    if (next[key].status === 'done') next[key] = { ...next[key], status: 'stale' };
  }
  return next;
}