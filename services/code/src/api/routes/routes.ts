import { Router } from 'express';
import { ApiControllers } from '../controllers/controller-set';
import { registerProjectRoutes } from './project.route';
import { registerGroupRoutes } from './group.route';
import { registerScopeRoutes } from './scope.route';
import { registerSessionRoutes } from './session.route';
import { registerTaskRoutes } from './task.route';
import { registerFsRoutes } from './fs.route';
import { registerFsWatchRoutes } from './fs-watch.route';
import { registerGitRoutes } from './git.route';
import { registerGitEventsRoutes } from './git-events.route';
import { registerSearchRoutes } from './search.route';
import { registerPrRoutes } from './pull-request.route';
import { registerTerminalRoutes } from './terminal.route';
import { registerDebugRoutes } from './debug.route';
import { registerAgentToolRoutes } from './agent-tool.route';
import { registerNetworkRoutes } from './network.route';

export function registerRoutes(controllers: ApiControllers): Router {
  const router = Router();
  router.use(registerProjectRoutes(controllers.project));
  router.use(registerGroupRoutes(controllers.group));
  router.use(registerScopeRoutes(controllers.scope));
  router.use(registerSessionRoutes(controllers.session));
  router.use(registerTaskRoutes(controllers.task));
  router.use(registerFsRoutes(controllers.fs));
  router.use(registerFsWatchRoutes(controllers.fsWatch));
  router.use(registerGitEventsRoutes(controllers.gitEvents));
  router.use(registerGitRoutes(controllers.git));
  router.use(registerSearchRoutes(controllers.search));
  router.use(registerPrRoutes(controllers.pullRequest));
  router.use(registerTerminalRoutes(controllers.terminal));
  router.use(registerDebugRoutes(controllers.debug));
  router.use(registerAgentToolRoutes(controllers.agentTool));
  router.use(registerNetworkRoutes());
  return router;
}