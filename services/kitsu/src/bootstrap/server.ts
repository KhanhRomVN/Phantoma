import fs from 'fs';
import path from 'path';
import { projectRoutes } from '../api/routes/project.route';
import { filesystemRoutes } from '../api/routes/filesystem.route';
import { ProjectService } from '../application/services/projects/project.service';
import { NodeProjectFileSystem } from '../infrastructure/filesystem/node-project-file-system';
import { ProjectJsonRepository } from '../infrastructure/persistence/json/project-json.repository';
import { chapterRoutes } from '../api/routes/chapter.route';
import { collectionRoutes } from '../api/routes/collection.route';
import { ChapterService } from '../application/services/chapters/chapter.service';
import { characterDefinition, glossaryDefinition, ignoredDefinition, sourceDefinition, volumeDefinition } from '../application/services/projects/collection.definitions';
import { inboxRoutes } from '../api/routes/inbox.route';
import { createStageHandlers } from '../infrastructure/worker/stage-handler.registry';
import { notificationRoutes } from '../api/routes/notification.route';
import { NotificationSqliteRepository } from '../infrastructure/persistence/sqlite/notification-sqlite.repository';
import { NodeImageReader } from '../infrastructure/filesystem/node-image-reader';
import { NodeSourceWatcher } from '../infrastructure/filesystem/node-source-watcher';
import { coverRoutes } from '../api/routes/cover.route';
import { NodeCoverStorage } from '../infrastructure/filesystem/node-cover-storage';
import { settingsRoutes } from '../api/routes/settings.route';
import { SettingsService } from '../application/services/settings/settings.service';
import { InboxService } from '../application/services/sources/inbox.service';
import { NodeSourceScanner } from '../infrastructure/filesystem/node-source-scanner';
import { ProjectCollectionService } from '../application/services/projects/project-collection.service';
import { workspaceRoutes } from '../api/routes/workspace.route';
import { PromptService } from '../application/services/prompts/prompt.service';
import { PageService } from '../application/services/workspace/page.service';
import { jobRoutes } from '../api/routes/job.route';
import { JobService } from '../application/services/pipeline/job.service';
import { createApp } from '../app';
import { isAlreadyRunning, registerToGateway } from '../utils/gateway-register';
import { loadServerConfig } from '../config/server.config';
import { openDatabase } from '../infrastructure/persistence/sqlite/connection';
import { JobSqliteRepository } from '../infrastructure/persistence/sqlite/job-sqlite.repository';
import { ProjectRegistrySqliteRepository } from '../infrastructure/persistence/sqlite/project-registry-sqlite.repository';
import { runStartupTasks } from '../startup/startup.runner';
import { printBanner, printStarted } from '../startup/welcome.screen';
import { printPortInUseGuide } from '../startup/port-guide';
import { createLogger } from '../utils/logger.util';

const SHUTDOWN_TIMEOUT_MS = 10000;
const logger = createLogger('Startup');

export async function startServer(): Promise<void> {
  if (await isAlreadyRunning('phantoma-kitsu')) process.exit(0);
  printBanner();
  const config = loadServerConfig();
  logger.info('Initializing database...', { dataDir: config.dataDir });
  const db = openDatabase(path.join(config.dataDir, 'kitsu.sql'));
  const jobs = new JobSqliteRepository(db);
  runStartupTasks({ jobs });
  logger.info('Database ready.');

  fs.mkdirSync(config.libraryRoot, { recursive: true });
  const files = new NodeProjectFileSystem(config.libraryRoot);
  const projects = new ProjectService(new ProjectJsonRepository(files, new ProjectRegistrySqliteRepository(db)));
  const chapters = new ChapterService(projects, files);
  const sources = new ProjectCollectionService(projects, files, sourceDefinition);
  const watcher = new NodeSourceWatcher();
  const ignored = new ProjectCollectionService<{ id: string; projectId: string; sourceId: string; name: string }>(projects, files, ignoredDefinition);
  const inbox = new InboxService(projects, chapters, sources, new NodeSourceScanner(config.libraryRoot), watcher, ignored);
  const routes = [
    jobRoutes(new JobService(jobs, chapters, [...createStageHandlers(config.libraryRoot).keys()]), chapters),
    workspaceRoutes(new PromptService(projects, files), new PageService(projects, chapters, files), new NodeImageReader(config.libraryRoot)),
    projectRoutes(projects),
    filesystemRoutes(),
    chapterRoutes(chapters),
    collectionRoutes('volumes', new ProjectCollectionService(projects, files, volumeDefinition)),
    collectionRoutes('glossary', new ProjectCollectionService(projects, files, glossaryDefinition)),
    collectionRoutes('characters', new ProjectCollectionService(projects, files, characterDefinition)),
    collectionRoutes('sources', sources),
    collectionRoutes('inbox-ignored', ignored),
    inboxRoutes(inbox),
    notificationRoutes(new NotificationSqliteRepository(db)),
    coverRoutes(projects, new NodeCoverStorage(config.libraryRoot)),
    settingsRoutes(new SettingsService(new NodeProjectFileSystem(config.dataDir), config.libraryRoot)),
  ];

  const server = createApp(config, routes).listen(config.port, config.host, () => {
    const { port } = server.address() as import('net').AddressInfo;
    registerToGateway(port);
    printStarted(config.host, port, config.dataDir);
  });

  server.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code === 'EADDRINUSE') printPortInUseGuide(config.port);
    else logger.error('Listen failed', error, { port: config.port });
    process.exit(1);
  });

  const shutdown = () => {
    setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
    watcher.stopAll();
    server.close(() => {
      db.close();
      process.exit(0);
    });
    server.closeIdleConnections();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}
