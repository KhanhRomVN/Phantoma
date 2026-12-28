import type { JobRepositoryPort } from '../application/ports/repositories/job.repository.port';

export interface StartupDependencies {
  jobs: JobRepositoryPort;
}

// Chạy lại nhiều lần cho cùng kết quả. Restore watcher và dọn temp thêm khi có source/LibraryRoot.
export function runStartupTasks({ jobs }: StartupDependencies): void {
  const interrupted = jobs.failInterrupted(new Date().toISOString(), 'Interrupted by server restart');
  if (interrupted > 0) console.warn('[Startup] marked interrupted jobs as failed', interrupted);
}