import crypto from 'crypto';
import type { NotificationRepositoryPort } from '../../application/ports/repositories/notification.repository.port';
import type { JobRepositoryPort } from '../../application/ports/repositories/job.repository.port';
import type { ChapterService } from '../../application/services/chapters/chapter.service';
import type { ProjectService } from '../../application/services/projects/project.service';
import type { Job } from '../../domain/job/job.types';
import { invalidateAfter, StageKey } from '../../domain/pipeline/pipeline.types';
import type { ProjectFileSystemPort } from '../../application/ports/filesystem/project-file-system.port';
import type { StageHandlerPort } from '../../application/ports/processing/stage-handler.port';

export class JobRunner {
  constructor(
    private readonly handlers: ReadonlyMap<StageKey, StageHandlerPort>,
    private readonly jobs: JobRepositoryPort,
    private readonly projects: ProjectService,
    private readonly chapters: ChapterService,
    private readonly files: ProjectFileSystemPort,
    private readonly notifications: NotificationRepositoryPort,
  ) {}

  async runNext(): Promise<void> {
    const job = this.jobs.claimNextQueued(new Date().toISOString());
    if (!job) return;
    try {
      this.finish(job.jobId, (await this.execute(job)) ? 'completed' : 'cancelled', null);
    } catch (error) {
      console.error('[JobRunner] job failed', job.jobId, job.stage, error);
      this.finish(job.jobId, 'failed', (error as Error).message);
    }
  }

  private async execute(job: Job): Promise<boolean> {
    const handler = this.handlers.get(job.stage);
    if (!handler) throw new Error(`Stage ${job.stage} is unavailable`);
    const project = await this.projects.get(job.projectId);
    const chapter = (await this.chapters.list(job.projectId)).find((item) => item.id === job.chapterId);
    if (!chapter) throw new Error('Chapter not found');
    const chapterPath = `${project.folder}/chapters/${chapter.folder}`;

    const done = await handler.run({
      chapterPath,
      onProgress: (progress) => {
        const current = this.jobs.findById(job.jobId);
        if (current) this.jobs.update({ ...current, progress });
      },
      isCancelled: () => this.jobs.findById(job.jobId)?.cancellationRequested ?? true,
    });
    if (!done) return false;

    const stages = invalidateAfter(chapter.stages, job.stage);
    stages[job.stage] = { status: 'done', progress: 100, outputVersion: chapter.stages[job.stage].outputVersion + 1 };
    await this.files.writeJson(`${chapterPath}/chapter.json`, { ...chapter, stages });
    return true;
  }

  private finish(jobId: string, status: 'completed' | 'cancelled' | 'failed', errorSummary: string | null): void {
    const job = this.jobs.findById(jobId);
    if (!job) return;
    this.jobs.update({
      ...job,
      status,
      progress: status === 'completed' ? 100 : job.progress,
      errorSummary,
      finishedAt: new Date().toISOString(),
    });
    this.notifications.insert({
      id: `ntf_${crypto.randomUUID()}`,
      kind: status === 'completed' ? 'success' : status === 'failed' ? 'error' : 'info',
      message: `${job.stage}: ${status}${errorSummary ? ` - ${errorSummary}` : ''}`,
      createdAt: new Date().toISOString(),
      readAt: null,
    });
  }
}