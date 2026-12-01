import { rgPath } from '@vscode/ripgrep';
import { ApiControllers } from '../api/controllers/controller-set';
import { ProjectController } from '../api/controllers/project.controller';
import { GroupController } from '../api/controllers/group.controller';
import { ScopeController } from '../api/controllers/scope.controller';
import { SessionController } from '../api/controllers/session.controller';
import { TaskController } from '../api/controllers/task.controller';
import { FsController } from '../api/controllers/fs.controller';
import { GitController } from '../api/controllers/git.controller';
import { PullRequestController } from '../api/controllers/pull-request.controller';
import { SearchController } from '../api/controllers/search.controller';
import { PathAccessPort } from '../application/ports/path-access.port';
import { ProjectPathAccessAdapter } from '../infrastructure/filesystem/project-path-access.adapter';
import { ProjectStorageAdapter } from '../infrastructure/filesystem/project-storage.adapter';
import { GitBranchAdapter } from '../infrastructure/git/git-branch.adapter';
import { UuidIdGeneratorAdapter } from '../infrastructure/id/uuid-id-generator.adapter';
import { groupRepository } from '../infrastructure/persistence/repositories/group.repository';
import { projectRepository } from '../infrastructure/persistence/repositories/project.repository';
import { scopeRepository } from '../infrastructure/persistence/repositories/scope.repository';
import { sessionRepository } from '../infrastructure/persistence/repositories/session.repository';
import { taskAttachmentRepository } from '../infrastructure/persistence/repositories/task-attachment.repository';
import { taskChecklistRepository } from '../infrastructure/persistence/repositories/task-checklist.repository';
import { taskDependencyRepository } from '../infrastructure/persistence/repositories/task-dependency.repository';
import { taskTagRepository } from '../infrastructure/persistence/repositories/task-tag.repository';
import { taskRepository } from '../infrastructure/persistence/repositories/task.repository';
import { workflowRepository } from '../infrastructure/persistence/repositories/workflow.repository';
import { workspacePanelRepository } from '../infrastructure/persistence/repositories/workspace-panel.repository';
import { worktreeRepository } from '../infrastructure/persistence/repositories/worktree.repository';
import { ProcessRunnerAdapter } from '../infrastructure/process/process-runner';
import { SearchService } from '../application/services/search/search.service';
import { fsWriteAdapter } from '../infrastructure/filesystem/fs-write.adapter';
import { FsQueryAdapter } from '../infrastructure/filesystem/fs-query.adapter';
import { ImageAdapter } from '../infrastructure/filesystem/image.adapter';
import { FsQueryService } from '../application/services/fs/fs-query.service';
import { FsWriteService } from '../application/services/fs/fs-write.service';
import { ImageService } from '../application/services/fs/image.service';
import { ReplaceAllService } from '../application/services/fs/replace-all.service';
import { PathValidationService } from '../application/services/fs/path-validation.service';
import { WriteGrantService } from '../application/services/fs/write-grant.service';
import { getConfig } from '../config/server.config';
import { PullRequestService } from '../application/services/pull-request/pull-request.service';
import { GitCommandAdapter } from '../infrastructure/git/git-command.adapter';
import { createGitServices } from '../application/services/git/git-services';
import { NodeFileAdapter } from '../infrastructure/filesystem/node-file.adapter';
import { NodeFileTreeAdapter } from '../infrastructure/filesystem/node-file-tree.adapter';
import { ChokidarWatcherAdapter } from '../infrastructure/filesystem/chokidar-watcher.adapter';
import { FileWatcherService } from '../application/services/fs/file-watcher.service';
import { GitEventsController } from '../api/controllers/git-events.controller';
import { GitSnapshotService } from '../application/services/git/git-snapshot.service';
import { GitRefreshScheduler } from '../application/services/git/git-refresh-scheduler.service';
import { GitSnapshotFeedService } from '../application/services/git/git-snapshot-feed.service';
import { withGitSnapshotInvalidation } from '../application/services/git/git-snapshot-invalidation';
import { FsWatchController } from '../api/controllers/fs-watch.controller';
import { createLogger } from '../utils/logger.util';
import { GitHubCommandAdapter } from '../infrastructure/github/github-command.adapter';
import { GroupService } from '../application/services/groups/group.service';
import { ProjectService } from '../application/services/projects/project.service';
import { ScopeService } from '../application/services/scopes/scope.service';
import { SessionService } from '../application/services/sessions/session.service';
import { TaskService } from '../application/services/tasks/task.service';
import { WorkflowService } from '../application/services/tasks/workflow.service';
import { WorktreeService } from '../application/services/projects/worktree.service';
import type { StartupTask } from '../startup/startup.runner';
import { createPurgeDefaultBranchScopesTask } from '../startup/tasks/purge-default-branch-scopes.task';
import { randomUUID } from 'crypto';
import type { Server } from 'http';
import { TerminalController } from '../api/controllers/terminal.controller';
import { TerminalGateway } from '../api/websocket/terminal.gateway';
import { NodePtyAdapter } from '../infrastructure/process/node-pty.adapter';
import { ProcessInspectorAdapter } from '../infrastructure/process/process-inspector.adapter';
import { TerminalHistoryStoreAdapter } from '../infrastructure/filesystem/terminal-history-store.adapter';
import { TerminalHistoryService } from '../application/services/terminal/terminal-history.service';
import { TerminalSessionService } from '../application/services/terminal/terminal-session.service';
import { TerminalTicketService } from '../application/services/terminal/terminal-ticket.service';
import os from 'os';
import { DebugController } from '../api/controllers/debug.controller';
import { DebugGateway } from '../api/websocket/debug.gateway';
import { LaunchConfigService } from '../application/services/debug/launch-config.service';
import { DebugTaskService } from '../application/services/debug/debug-task.service';
import { DebugSessionService } from '../application/services/debug/debug-session.service';
import { JsDebugAdapter } from '../infrastructure/debug/js-debug.adapter';
import { DapSocketAdapter } from '../infrastructure/debug/dap-socket.adapter';
import { DebugProcessAdapter } from '../infrastructure/debug/debug-process.adapter';
import { DesignController } from '../api/controllers/design.controller';
import { DesignService } from '../application/services/design/design.service';
import { DesignCompilerService } from '../application/services/design/design-compiler.service';
import { DesignFileStorageAdapter } from '../infrastructure/design/design-file-storage.adapter';
import { EsbuildPageCompilerAdapter } from '../infrastructure/design/esbuild-page-compiler.adapter';

export interface Container {
  apiControllers: ApiControllers;
  startupTasks: StartupTask[];
  attachRealtime: (server: Server) => void;
  dispose: () => Promise<void>;
}

export function createContainer(dataDir: string): Container {
  const processRunner = new ProcessRunnerAdapter();
  const prService = new PullRequestService(new GitHubCommandAdapter(), new GitCommandAdapter(), processRunner);
  const ids = new UuidIdGeneratorAdapter();
  const git = new GitBranchAdapter();
  const storage = new ProjectStorageAdapter(dataDir);
  const pathAccess = new ProjectPathAccessAdapter(() => worktreeRepository.listAll().map((w) => w.path));

  const projectService = new ProjectService(
    projectRepository,
    sessionRepository,
    workspacePanelRepository,
    worktreeRepository,
    git,
    ids,
    storage,
  );
  const worktreeService = new WorktreeService(projectRepository, worktreeRepository, git, ids);
  const sessionService = new SessionService(
    projectRepository,
    sessionRepository,
    workspacePanelRepository,
    worktreeRepository,
    git,
    ids,
  );
  const scopeService = new ScopeService(scopeRepository, worktreeRepository, git, ids);
  const taskService = new TaskService(
    taskRepository,
    taskTagRepository,
    taskChecklistRepository,
    taskAttachmentRepository,
    taskDependencyRepository,
    projectRepository,
    ids,
  );
  const workflowService = new WorkflowService(workflowRepository, taskRepository);
  const groupService = new GroupService(groupRepository, ids);

  const gitCommandAdapter = new GitCommandAdapter();
  const fsReadAdapter = new FsQueryAdapter(gitCommandAdapter);
  const imageAdapter = new ImageAdapter(dataDir);
  const fsQueryService = new FsQueryService(fsReadAdapter, pathAccess);
  const writeGrantService = new WriteGrantService(getConfig().grantSecret, pathAccess);
  const fsWriteService = new FsWriteService(fsWriteAdapter, pathAccess, writeGrantService);
  const imageService = new ImageService(imageAdapter, pathAccess);
  const fileWatcherService = new FileWatcherService(new ChokidarWatcherAdapter(), pathAccess);
  const rawGitServices = createGitServices({
    git: new GitCommandAdapter(),
    branches: git,
    fileSystem: new NodeFileAdapter(),
    tree: new NodeFileTreeAdapter(),
    processes: processRunner,
  });
  const gitSnapshots = new GitSnapshotService(rawGitServices.status);
  const gitRefreshScheduler = new GitRefreshScheduler(
    (root) => rawGitServices.remote.fetch(root),
    (root, result) => gitSnapshots.markRemote(root, result),
  );
  const gitServices = withGitSnapshotInvalidation(rawGitServices, gitSnapshots, gitRefreshScheduler);
  const gitSnapshotFeed = new GitSnapshotFeedService(
    fileWatcherService,
    gitSnapshots,
    gitRefreshScheduler,
    pathAccess,
  );

  const terminalConfig = getConfig();
  const terminalSessions = new TerminalSessionService(
    new NodePtyAdapter(),
    new ProcessInspectorAdapter(),
    pathAccess,
    () => randomUUID(),
  );
  const terminalTickets = new TerminalTicketService(() => randomUUID());
  const terminalHistory = new TerminalHistoryService(
    new TerminalHistoryStoreAdapter(terminalConfig.terminalHistoryDir, terminalConfig.legacyTerminalHistoryDirs),
  );
  const terminalGateway = new TerminalGateway(terminalSessions, terminalTickets, terminalConfig.allowedOrigins);

  const debugFiles = new NodeFileAdapter();
  const launchConfigService = new LaunchConfigService(debugFiles, pathAccess, {
    platformKey: process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'osx' : 'linux',
    homeDir: os.homedir(),
    getEnv: (name) => process.env[name],
  });
  const debugProcesses = new DebugProcessAdapter();
  const debugTasks = new DebugTaskService(debugFiles, launchConfigService, debugProcesses, pathAccess, [
    os.tmpdir(),
    '/tmp',
  ]);
  const debugSessions = new DebugSessionService(
    new JsDebugAdapter(terminalConfig.jsDebugDirs),
    new DapSocketAdapter(),
    debugProcesses,
    debugTasks,
    launchConfigService,
    pathAccess,
  );
  const debugTickets = new TerminalTicketService(() => randomUUID());
  const debugGateway = new DebugGateway(debugSessions, debugTickets, terminalConfig.allowedOrigins);

  const designStorage = new DesignFileStorageAdapter(dataDir);
  const designService = new DesignService(designStorage, pathAccess);
  const designCompiler = new DesignCompilerService(
    designStorage,
    new EsbuildPageCompilerAdapter(terminalConfig.designNodePaths),
    pathAccess,
  );

  const apiControllers: ApiControllers = {
    project: new ProjectController(projectService, worktreeService, imageService),
    group: new GroupController(groupService),
    scope: new ScopeController(scopeService),
    session: new SessionController(sessionService),
    task: new TaskController(taskService, workflowService),
    fs: new FsController(
      fsQueryService,
      fsWriteService,
      imageService,
      new ReplaceAllService(fsReadAdapter, fsWriteAdapter, pathAccess),
      new PathValidationService(fsReadAdapter, pathAccess),
      writeGrantService,
    ),
    fsWatch: new FsWatchController(fileWatcherService),
    git: new GitController(pathAccess, gitServices, gitSnapshots),
    gitEvents: new GitEventsController(gitSnapshotFeed),
    pullRequest: new PullRequestController(pathAccess, prService),
    search: new SearchController(pathAccess, new SearchService(processRunner, rgPath)),
    terminal: new TerminalController(terminalSessions, terminalHistory, terminalTickets),
    debug: new DebugController(debugSessions, launchConfigService, debugTickets),
    design: new DesignController(designService, designCompiler),
  };

  const logger = createLogger('Container');
  const disposables: Array<{ name: string; dispose: () => Promise<void> | void }> = [
    { name: 'git-snapshot-feed', dispose: () => gitSnapshotFeed.dispose() },
    { name: 'git-refresh-scheduler', dispose: () => gitRefreshScheduler.dispose() },
    { name: 'file-watcher', dispose: () => fileWatcherService.dispose() },
    { name: 'terminal-gateway', dispose: () => terminalGateway.dispose() },
    { name: 'terminal-sessions', dispose: () => terminalSessions.dispose() },
    { name: 'debug-gateway', dispose: () => debugGateway.dispose() },
    { name: 'debug-sessions', dispose: () => debugSessions.dispose() },
  ];
  let disposePromise: Promise<void> | undefined;
  const dispose = (): Promise<void> => {
    disposePromise ??= (async () => {
      for (const resource of disposables) {
        try {
          await resource.dispose();
        } catch (error) {
          logger.error(`Failed to dispose ${resource.name}:`, error);
        }
      }
    })();
    return disposePromise;
  };

  return {
    apiControllers,
    startupTasks: [createPurgeDefaultBranchScopesTask(scopeService)],
    attachRealtime: (server) => {
      terminalGateway.attach(server);
      debugGateway.attach(server);
    },
    dispose,
  };
}