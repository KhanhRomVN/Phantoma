import type { GitRefreshScheduler } from './git-refresh-scheduler.service';
import type { GitSnapshotService } from './git-snapshot.service';
import type { GitServices } from './git-services';

type AsyncMethod = (...args: any[]) => Promise<unknown>;

function invalidating<T extends Record<string, any>>(
  target: T,
  names: Array<keyof T>,
  onDone: (args: unknown[]) => void,
): T {
  const wrapped: Record<string, unknown> = { ...target };
  for (const name of names) {
    const original = target[name] as AsyncMethod;
    wrapped[name as string] = async (...args: unknown[]) => {
      try {
        return await original(...args);
      } finally {
        onDone(args);
      }
    };
  }
  return wrapped as T;
}

export function withGitSnapshotInvalidation(
  services: GitServices,
  snapshots: GitSnapshotService,
  scheduler: GitRefreshScheduler,
): GitServices {
  const touchAll = (args: unknown[]) => {
    for (const arg of args) if (typeof arg === 'string') snapshots.touch(arg);
  };

  const write = invalidating(
    services.write,
    ['checkout', 'commit', 'stage', 'scopeTransfer', 'stageAll', 'unstage', 'unstageAll', 'discard'],
    touchAll,
  );
  const branch = invalidating(services.branch, ['publishBranch', 'pruneOrphanBranches'], touchAll);
  const remote = invalidating(services.remote, ['push', 'commitPushFiles'], touchAll);
  const worktree = invalidating(
    services.worktree,
    ['createBranch', 'deleteBranch', 'deleteRemoteBranch'],
    touchAll,
  );
  const branchSync = invalidating(services.branchSync, ['apply'], touchAll);

  return {
    ...services,
    write,
    branch,
    worktree,
    branchSync,
    remote: { ...remote, fetch: (root: string) => scheduler.fetchNow(root) },
  };
}