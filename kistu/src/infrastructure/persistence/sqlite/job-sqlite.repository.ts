import type { Database } from 'better-sqlite3';
import type { JobRepositoryPort } from '../../../application/ports/repositories/job.repository.port';
import type { Job } from '../../../domain/job/job.types';

const COLUMNS = `job_id AS jobId, project_id AS projectId, chapter_id AS chapterId, stage, status, progress,
  created_at AS createdAt, started_at AS startedAt, finished_at AS finishedAt, input_version AS inputVersion,
  config_snapshot AS configSnapshot, error_summary AS errorSummary, cancellation_requested AS cancellationRequested`;

type JobRow = Omit<Job, 'configSnapshot' | 'cancellationRequested'> & {
  configSnapshot: string;
  cancellationRequested: number;
};

const toJob = (row: JobRow): Job => ({
  ...row,
  configSnapshot: JSON.parse(row.configSnapshot),
  cancellationRequested: row.cancellationRequested === 1,
});

const toParams = (job: Job) => ({
  ...job,
  configSnapshot: JSON.stringify(job.configSnapshot),
  cancellationRequested: job.cancellationRequested ? 1 : 0,
});

export class JobSqliteRepository implements JobRepositoryPort {
  constructor(private readonly db: Database) {}

  insert(job: Job): void {
    this.db
      .prepare(
        `INSERT INTO jobs (job_id, project_id, chapter_id, stage, status, progress, created_at, started_at,
           finished_at, input_version, config_snapshot, error_summary, cancellation_requested)
         VALUES (@jobId, @projectId, @chapterId, @stage, @status, @progress, @createdAt, @startedAt,
           @finishedAt, @inputVersion, @configSnapshot, @errorSummary, @cancellationRequested)`,
      )
      .run(toParams(job));
  }

  findById(jobId: string): Job | null {
    const row = this.db.prepare(`SELECT ${COLUMNS} FROM jobs WHERE job_id = ?`).get(jobId) as JobRow | undefined;
    return row ? toJob(row) : null;
  }

  listByProject(projectId: string): Job[] {
    const rows = this.db
      .prepare(`SELECT ${COLUMNS} FROM jobs WHERE project_id = ? ORDER BY created_at DESC`)
      .all(projectId) as JobRow[];
    return rows.map(toJob);
  }

  update(job: Job): void {
    this.db
      .prepare(
        `UPDATE jobs SET status = @status, progress = @progress, started_at = @startedAt,
           finished_at = @finishedAt, error_summary = @errorSummary,
           cancellation_requested = @cancellationRequested WHERE job_id = @jobId`,
      )
      .run(toParams(job));
  }

  claimNextQueued(startedAt: string): Job | null {
    const row = this.db
      .prepare(
        `UPDATE jobs SET status = 'running', started_at = ?
         WHERE job_id = (SELECT job_id FROM jobs WHERE status = 'queued' ORDER BY created_at LIMIT 1)
         RETURNING ${COLUMNS}`,
      )
      .get(startedAt) as JobRow | undefined;
    return row ? toJob(row) : null;
  }

  failInterrupted(finishedAt: string, reason: string): number {
    return this.db
      .prepare(
        `UPDATE jobs SET status = 'failed', finished_at = ?, error_summary = ?
         WHERE status IN ('running', 'cancelling')`,
      )
      .run(finishedAt, reason).changes;
  }
}