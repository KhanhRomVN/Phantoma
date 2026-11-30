import { getModuleService } from '../../features/chat/registries/module.registry';

export interface CodeProjectInfo {
  id: string;
  name?: string;
  path?: string;
  explorerRoot?: string | null;
}

const callCode = <T>(name: string, fallback: T, ...args: any[]): T =>
  getModuleService('code', name)?.(...args) ?? fallback;

export const useCurrentProject = (): CodeProjectInfo | undefined =>
  callCode<CodeProjectInfo | undefined>('useCurrentProject', undefined);

export const useProjectExplorerRoot = (projectId: string | null | undefined): string | null =>
  callCode<string | null>('useProjectExplorerRoot', null, projectId);

export const useActiveDesignId = (): string | null =>
  callCode<string | null>('useActiveDesignId', null);

export const getCurrentProject = (): CodeProjectInfo | undefined =>
  callCode<CodeProjectInfo | undefined>('getCurrentProject', undefined);

export const getProjectById = (id: string): CodeProjectInfo | undefined =>
  callCode<CodeProjectInfo | undefined>('getProjectById', undefined, id);

export const getWorkspaceRoot = (project: CodeProjectInfo | undefined): string | null =>
  project?.explorerRoot ?? project?.path ?? null;