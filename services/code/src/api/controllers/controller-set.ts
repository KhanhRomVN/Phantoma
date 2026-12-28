import type { ProjectController } from './project.controller';
import type { GroupController } from './group.controller';
import type { ScopeController } from './scope.controller';
import type { SessionController } from './session.controller';
import type { TaskController } from './task.controller';
import type { FsController } from './fs.controller';
import type { FsWatchController } from './fs-watch.controller';
import type { GitController } from './git.controller';
import type { GitEventsController } from './git-events.controller';
import type { PullRequestController } from './pull-request.controller';
import type { SearchController } from './search.controller';
import type { TerminalController } from './terminal.controller';
import type { DebugController } from './debug.controller';
import type { AgentToolController } from './agent-tool.controller';

export interface ApiControllers {
  project: ProjectController;
  group: GroupController;
  scope: ScopeController;
  session: SessionController;
  task: TaskController;
  fs: FsController;
  fsWatch: FsWatchController;
  git: GitController;
  gitEvents: GitEventsController;
  pullRequest: PullRequestController;
  search: SearchController;
  terminal: TerminalController;
  debug: DebugController;
  agentTool: AgentToolController;
}