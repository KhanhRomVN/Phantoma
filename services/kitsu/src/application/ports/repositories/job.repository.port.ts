import type { Job } from '../../../domain/job/job.types';

export interface JobRepositoryPort {
  insert(job: Job): void;
  findById(jobId: string): Job | null;
  listByProject(projectId: string): Job[];
  update(job: Job): void;
  claimNextQueued(startedAt: string): Job | null;
  failInterrupted(finishedAt: string, reason: string): number;
}