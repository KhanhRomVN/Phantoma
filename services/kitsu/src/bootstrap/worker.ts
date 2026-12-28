import fs from 'fs';
import path from 'path';
import { ChapterService } from '../application/services/chapters/chapter.service';
import { ProjectService } from '../application/services/projects/project.service';
import { loadProcessingConfig } from '../config/processing.config';
import { NodeProjectFileSystem } from '../infrastructure/filesystem/node-project-file-system';
import { openDatabase } from '../infrastructure/persistence/sqlite/connection';
import { JobSqliteRepository } from '../infrastructure/persistence/sqlite/job-sqlite.repository';
import { ProjectJsonRepository } from '../infrastructure/persistence/json/project-json.repository';
import { ProjectRegistrySqliteRepository } from '../infrastructure/persistence/sqlite/project-registry-sqlite.repository';
import { JobRunner } from '../infrastructure/worker/job-runner';
import { createStageHandlers } from '../infrastructure/worker/stage-handler.registry';
import { NotificationSqliteRepository } from '../infrastructure/persistence/sqlite/notification-sqlite.repository';

export function startWorker(): void {
  const { pollMs, dataDir, libraryRoot } = loadProcessingConfig();
  fs.mkdirSync(libraryRoot, { recursive: true });
  const db = openDatabase(path.join(dataDir, 'kitsu.sql'));
  const files = new NodeProjectFileSystem(libraryRoot);
  const projects = new ProjectService(new ProjectJsonRepository(files, new ProjectRegistrySqliteRepository(db)));
  const runner = new JobRunner(createStageHandlers(libraryRoot), new JobSqliteRepository(db), projects, new ChapterService(projects, files), files, new NotificationSqliteRepository(db));

  let busy = false;
  const timer = setInterval(() => {
    if (busy) return;
    busy = true;
    runner
      .runNext()
      .catch((error) => console.error('[Worker] poll failed', error))
      .finally(() => {
        busy = false;
      });
  }, pollMs);

  const shutdown = () => {
    clearInterval(timer);
    db.close();
    process.exit(0);
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);

  process.stdout.write('kitsu-worker ready\n');
}
