import type { StageKey } from '../pipeline/pipeline.types';

export type JobStatus = 'queued' | 'running' | 'cancelling' | 'cancelled' | 'completed' | 'failed';

export interface Job {
  jobId: string;
  projectId: string;
  chapterId: string;
  stage: StageKey;
  status: JobStatus;
  progress: number;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  inputVersion: number;
  configSnapshot: Record<string, unknown>;
  errorSummary: string | null;
  cancellationRequested: boolean;
}

const TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  queued: ['running', 'cancelled'],
  running: ['completed', 'failed', 'cancelling'],
  cancelling: ['cancelled', 'failed'],
  cancelled: [],
  completed: [],
  failed: [],
};

export function canTransition(from: JobStatus, to: JobStatus): boolean {
  return TRANSITIONS[from].includes(to);
}