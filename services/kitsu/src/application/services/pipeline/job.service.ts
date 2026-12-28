import crypto from 'crypto';
import type { Job } from '../../../domain/job/job.types';
import { missingPrerequisite, STAGE_KEYS, StageKey } from '../../../domain/pipeline/pipeline.types';
import { AppError } from '../../errors/app.error';
import type { JobRepositoryPort } from '../../ports/repositories/job.repository.port';
import type { ChapterService } from '../chapters/chapter.service';

export class JobService {
  constructor(
    private readonly jobs: JobRepositoryPort,
    private readonly chapters: ChapterService,
    private readonly availableStages: readonly StageKey[],
  ) {}

  stages() {
    return STAGE_KEYS.map((stage) => ({ stage, available: this.availableStages.includes(stage) }));
  }

  list(projectId: string): Job[] {
    return this.jobs.listByProject(projectId);
  }

  async run(projectId: string, chapterId: string, stage: string): Promise<Job> {
    const key = stage as StageKey;
    if (!STAGE_KEYS.includes(key)) throw new AppError('Unknown stage');
    if (!this.availableStages.includes(key)) throw new AppError(`Stage ${key} is unavailable`, 409);
    const chapter = (await this.chapters.list(projectId)).find((item) => item.id === chapterId);
    if (!chapter) throw new AppError('Chapter not found', 404);
    const missing = missingPrerequisite(chapter.stages, key);
    if (missing) throw new AppError(`Run ${missing} before ${key}`, 409);

    const job: Job = {
      jobId: `job_${crypto.randomUUID()}`,
      projectId,
      chapterId,
      stage: key,
      status: 'queued',
      progress: 0,
      createdAt: new Date().toISOString(),
      startedAt: null,
      finishedAt: null,
      inputVersion: chapter.stages[key].outputVersion,
      configSnapshot: {},
      errorSummary: null,
      cancellationRequested: false,
    };
    try {
      this.jobs.insert(job);
    } catch (error) {
      if ((error as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') {
        throw new AppError('This stage is already running', 409);
      }
      throw error;
    }
    return job;
  }

  cancel(jobId: string): Job {
    const job = this.jobs.findById(jobId);
    if (!job) throw new AppError('Job not found', 404);
    if (job.status === 'queued') {
      job.status = 'cancelled';
      job.finishedAt = new Date().toISOString();
    } else if (job.status === 'running') {
      job.status = 'cancelling';
    } else {
      return job;
    }
    job.cancellationRequested = true;
    this.jobs.update(job);
    return job;
  }
}