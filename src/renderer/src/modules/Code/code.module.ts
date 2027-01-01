/**
 * ------------------------------------------------------------------
 * Code Module Definition
 * ------------------------------------------------------------------
 * Đăng ký Code module vào Zen: tool registry, executor, parser,
 * renderer, system prompt của từng agent, dữ liệu MCP tool sets
 * (roleTools/singleAgentTools/getOpenAgentIds — logic sống ở core
 * mcp/mcp-tool-sets) và conversation scope.
 *
 * Main constants:
 * - codeModule : ZenModule chứa tagRegistry, executors, parsers, renderers, prompts
 *
 * Main functions:
 * - bypass() : Lấy cờ bypassIgnore từ ExecutorOptions
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
// ── Utils ──
import { ZenModule, ExecutorOptions } from '@renderer/modules/Code/shared/zen/zen-bridge';
import type { McpToolDefinition } from '@renderer/widgets/Zen/features/chat/types/agent/zen_module.types';
import { CODE_TAG_REGISTRY } from './agent/tag-registry';
import { workflowToolkit } from '@renderer/widgets/Zen/features/chat/blocks/block.toolkit';
import { CAPABILITIES as CODE_CAPABILITIES } from './agent/prompts/code/config';
import { CAPABILITIES as ORCHESTRATOR_CAPABILITIES } from './agent/prompts/orchestrator/config';
import { CAPABILITIES as PLANNER_CAPABILITIES } from './agent/prompts/planner/config';
import { CAPABILITIES as EXECUTOR_CAPABILITIES } from './agent/prompts/executor/config';
import { CAPABILITIES as REVIEWER_CAPABILITIES } from './agent/prompts/reviewer/config';
import { DeleteFileRenderer, executeDeleteFile, parseDeleteFile } from './agent/tools/delete-file';
import { FindFilesRenderer, executeFindFiles, parseFindFiles } from './agent/tools/find-files';

import { GrepRenderer, executeGrep, parseGrep } from './agent/tools/grep';
import { ListFilesRenderer, executeListFiles, parseListFiles } from './agent/tools/list-files';
import { ReadFileRenderer, executeReadFile, parseReadFile } from './agent/tools/read-file';
import { ReadSkillRenderer, executeReadSkill, parseReadSkill } from './agent/tools/read-skill';
import {
  ReplaceInFileRenderer,
  executeReplaceInFile,
  parseReplaceInFile,
} from './agent/tools/replace-in-file';
import {
  RunCommandRenderer,
  executeRunCommand,
  setRunCommandValidator,
  parseRunCommand,
} from './agent/tools/run-command';
import {
  WriteToFileRenderer,
  executeWriteToFile,
  parseWriteToFile,
} from './agent/tools/write-to-file';
import { SecurityValidator } from './shared/utils/security.util';
import { useCodeStore } from './shared/stores/code.store';
import { getOpenAgentIds } from '@renderer/widgets/Zen/context/AgentWorkspace';
import { ipcService } from '@renderer/services/ipc.service';
import { resolveWorkspacePath } from './shared/utils/path-resolver.util';
import { CODE_SHOW_EXPLORER_EVENT } from '@renderer/utils/code-explorer-event';
import { registerFileEditorSync } from '@renderer/services/file-editor-sync.service';
import { fileWatcherService } from './shared/services/file-watcher.service';
import { executeMoveFile } from './agent/tools/move-file';
import { executeListTasks, parseListTasks, ListTasksRenderer } from './agent/tools/list-tasks';
import { executeGetTask, parseGetTask, GetTaskRenderer } from './agent/tools/get-task';
import { executeCreateTask, parseCreateTask, CreateTaskRenderer } from './agent/tools/create-task';
import { executeUpdateTask, parseUpdateTask, UpdateTaskRenderer } from './agent/tools/update-task';
import { executeAssignTask, parseAssignTask, AssignTaskRenderer } from './agent/tools/assign-task';
import {
  executeCreateWorkflow,
  parseCreateWorkflow,
  CreateWorkflowRenderer,
} from './agent/tools/create-workflow';
import {
  executeGetWorkflow,
  parseGetWorkflow,
  GetWorkflowRenderer,
} from './agent/tools/get-workflow';
import {
  executeUpdateWorkflow,
  parseUpdateWorkflow,
  UpdateWorkflowRenderer,
} from './agent/tools/update-workflow';
import {
  combinePromptsForMode,
  buildToolFormatReminder as buildCodeToolFormatReminder,
  type ToolFormat as CodeToolFormat,
} from './agent/prompts/code';
import { buildAgentPrompt } from './agent/agent.registry';
import { TOOL_DOCS } from './agent/prompts/code/tools-reference';
import { ORCHESTRATOR_TOOLS } from './agent/prompts/orchestrator/tools-reference';
import { PLANNER_TOOLS } from './agent/prompts/planner/tools-reference';
import { REVIEWER_TOOLS } from './agent/prompts/reviewer/tools-reference';

// ─── Functions ───────────────────────────────────────────────────────────────
const bypass = (o?: ExecutorOptions) => o?.bypassIgnore ?? false;

const checkpoint = async (
  params: any,
  conversationId?: string,
  mustExist = true,
): Promise<boolean> => {
  const inputPath = params?.path || params?.file_path;
  if (!inputPath || !conversationId) return false;
  if (localStorage.getItem('zen-checkpoint-enabled') === 'false') return false;
  try {
    return !!(await ipcService.invoke('checkpoint:create', {
      conversationId,
      filePath: await resolveWorkspacePath(inputPath),
      mustExist,
    }));
  } catch (error) {
    console.warn('[Checkpoint] Not saved, revert cannot restore this file', inputPath, error);
    return false;
  }
};

setRunCommandValidator((command: string) => SecurityValidator.validateCommand(command));

// ─── MCP tool sets (dữ liệu cho core mcp/mcp-tool-sets) ───────────────────────
// ASSUMED: single-agent = không có panel workflow agent nào trong session active
const SINGLE_AGENT_TOOLS: readonly string[] = TOOL_DOCS.map((doc) => doc[0]);

const EXECUTOR_TOOLS: readonly string[] = [
  'read_file',
  'write_to_file',
  'replace_in_file',
  'list_files',
  'find_files',
  'grep',
  'delete_file',
  'run_command',
  'send_message',
];

const CODE_ROLE_TOOLS: Record<string, readonly string[]> = {
  orchestrator: ORCHESTRATOR_TOOLS,
  planner: PLANNER_TOOLS,
  executor: EXECUTOR_TOOLS,
  reviewer: REVIEWER_TOOLS,
};

window.addEventListener(CODE_SHOW_EXPLORER_EVENT, () => {
  useCodeStore.getState().setActivityPanelTab('explore');
});
registerFileEditorSync({
  markUnsaved: (fileId, content) => useCodeStore.getState().markFileAsUnsaved(fileId, content),
  markSaved: (fileId) => useCodeStore.getState().markFileAsSaved(fileId),
  setOriginalContent: (fileId, content) =>
    useCodeStore.getState().setOriginalContent(fileId, content),
  isDirty: (fileId) => {
    const state = useCodeStore.getState();
    return !!state.projects.find((p) => p.id === state.currentProjectId)?.unsavedFiles.has(fileId);
  },
  notifyContent: (filePath, content) => fileWatcherService.updateContent(filePath, content),
});

// ─── Constants ───────────────────────────────────────────────────────────────
// ASSUMED: mọi tool trong CODE_TAG_REGISTRY có field `mcp` đều có định nghĩa MCP; tool nào được mở tùy mode qua getMcpToolNames (git_status display-only nên không có `mcp`)
const CODE_MCP_TOOLS: McpToolDefinition[] = Object.values(CODE_TAG_REGISTRY).flatMap((tag) =>
  tag.mcp ? [{ name: tag.id, ...tag.mcp }] : [],
);

export const codeModule: ZenModule = {
  tagRegistry: CODE_TAG_REGISTRY,
  id: 'code',
  mcpTools: CODE_MCP_TOOLS,
  singleAgentTools: SINGLE_AGENT_TOOLS,
  roleTools: CODE_ROLE_TOOLS,
  getOpenAgentIds: getOpenAgentIds,
  getConversationScope: () => {
    const state = useCodeStore.getState();
    const project = state.projects.find((p) => p.id === state.currentProjectId);
    const sessionId = state.activeWorkspaceSessionId;
    const worktreeId = project?.branches?.find((b) =>
      b.sessions?.some((s) => s.id === sessionId),
    )?.id;
    return worktreeId ? `code:${worktreeId}` : null;
  },
  services: {
    combinePromptsForMode,
    useCurrentProject: () =>
      useCodeStore((s) => s.projects.find((p) => p.id === s.currentProjectId)),
    useProjectExplorerRoot: (projectId: string | null | undefined) =>
      useCodeStore((s) => s.projects.find((p) => p.id === projectId)?.explorerRoot ?? null),
    getCurrentProject: () => {
      const state = useCodeStore.getState();
      return state.projects?.find((p) => p.id === state.currentProjectId);
    },
    getProjectById: (id: string) => useCodeStore.getState().projects.find((p) => p.id === id),
    getWorktreeById: (id: string) => {
      for (const project of useCodeStore.getState().projects) {
        const branch = project.branches?.find((b) => b.id === id);
        if (branch) return { projectId: project.id, path: branch.path, name: branch.name };
      }
      return undefined;
    },
  },
  capabilities: {
    multiAgent: true,
  },
  executors: {
    read_file: async (a, c, o) =>
      (await executeReadFile(a.params, bypass(o), c.folderPath))?.output || null,
    write_to_file: async (a, c, o) => {
      await checkpoint(a.params, c.conversationIdRef?.current, false);
      return executeWriteToFile(
        a.params,
        bypass(o),
        c.conversationIdRef?.current,
        (a as any).actionId,
      );
    },
    replace_in_file: async (a, c, o) => {
      await checkpoint(a.params, c.conversationIdRef?.current);
      return executeReplaceInFile(
        a.params,
        bypass(o),
        c.conversationIdRef?.current,
        (a as any).actionId,
      );
    },

    list_files: async (a, c, o) => executeListFiles(a.params, bypass(o), c.folderPath),
    find_files: async (a) => (await executeFindFiles((a.params) as Parameters<typeof executeFindFiles>[0]))?.output || null,
    delete_file: async (a, c) => {
      await checkpoint(a.params, c.conversationIdRef?.current);
      return executeDeleteFile(a.params);
    },
    grep: async (a) => executeGrep(a.params),
    move_file: async (a, c) => {
      const { file_path, target_folder_path } = a.params || {};
      const conversationId = c.conversationIdRef?.current;
      // Chỉ ghi nhận đích khi nguồn đã backup được, nếu không revert sẽ xoá mất file
      if (target_folder_path && (await checkpoint(a.params, conversationId))) {
        const fileName = String(file_path).split(/[\\/]/).pop();
        const destination = `${String(target_folder_path).replace(/[\\/]$/, '')}/${fileName}`;
        await checkpoint({ file_path: destination }, conversationId, false);
      }
      return executeMoveFile((a.params) as Parameters<typeof executeMoveFile>[0]);
    },
    run_command: async (a, ctx) => executeRunCommand(a, ctx),

    read_skill: async (a) => executeReadSkill((a.params || {}) as Parameters<typeof executeReadSkill>[0]),
    ...workflowToolkit.executors,
    list_tasks: async (a) => executeListTasks(a.params),
    get_task: async (a) => executeGetTask(a.params),
    create_task: async (a) => executeCreateTask(a.params),
    update_task: async (a) => executeUpdateTask(a.params),
    assign_task: async (a) => executeAssignTask(a.params),
    create_workflow: async (a) => executeCreateWorkflow(a.params),
    get_workflow: async (a) => executeGetWorkflow(a.params),
    update_workflow: async (a) => executeUpdateWorkflow(a.params),
  },
  parsers: {
    read_file: parseReadFile,
    write_to_file: parseWriteToFile,
    replace_in_file: parseReplaceInFile,
    list_files: parseListFiles,
    find_files: parseFindFiles,
    grep: parseGrep,
    delete_file: parseDeleteFile,

    run_command: parseRunCommand,

    read_skill: parseReadSkill,
    ...workflowToolkit.parsers,
    list_tasks: parseListTasks,
    get_task: parseGetTask,
    create_task: parseCreateTask,
    update_task: parseUpdateTask,
    assign_task: parseAssignTask,
    create_workflow: parseCreateWorkflow,
    get_workflow: parseGetWorkflow,
    update_workflow: parseUpdateWorkflow,
  },
  renderers: {
    read_file: ReadFileRenderer,
    list_files: ListFilesRenderer,
    find_files: FindFilesRenderer,
    grep: GrepRenderer,
    delete_file: DeleteFileRenderer,

    read_skill: ReadSkillRenderer,

    write_to_file: WriteToFileRenderer,
    replace_in_file: ReplaceInFileRenderer,
    run_command: RunCommandRenderer,

    ...workflowToolkit.renderers,
    list_tasks: ListTasksRenderer,
    get_task: GetTaskRenderer,
    create_task: CreateTaskRenderer,
    update_task: UpdateTaskRenderer,
    assign_task: AssignTaskRenderer,
    create_workflow: CreateWorkflowRenderer,
    get_workflow: GetWorkflowRenderer,
    update_workflow: UpdateWorkflowRenderer,
  },
  prompts: {
    systemPrompts: new Map([
      [
        'code',
        {
          getCapabilities: () => CODE_CAPABILITIES,
          buildPrompt: (config: any) => buildAgentPrompt('code', config),
          buildToolFormatReminder: (format) =>
            buildCodeToolFormatReminder(format as CodeToolFormat),
        },
      ],
      [
        'orchestrator',
        {
          getCapabilities: () => ORCHESTRATOR_CAPABILITIES,
          buildPrompt: (config: any) => buildAgentPrompt('orchestrator', config),
          buildToolFormatReminder: (format) =>
            buildCodeToolFormatReminder(format as CodeToolFormat),
        },
      ],
      [
        'planner',
        {
          getCapabilities: () => PLANNER_CAPABILITIES,
          buildPrompt: (config: any) => buildAgentPrompt('planner', config),
          buildToolFormatReminder: (format) =>
            buildCodeToolFormatReminder(format as CodeToolFormat),
        },
      ],
      [
        'executor',
        {
          getCapabilities: () => EXECUTOR_CAPABILITIES,
          buildPrompt: (config: any) => buildAgentPrompt('executor', config),
          buildToolFormatReminder: (format) =>
            buildCodeToolFormatReminder(format as CodeToolFormat),
        },
      ],
      [
        'reviewer',
        {
          getCapabilities: () => REVIEWER_CAPABILITIES,
          buildPrompt: (config: any) => buildAgentPrompt('reviewer', config),
          buildToolFormatReminder: (format) =>
            buildCodeToolFormatReminder(format as CodeToolFormat),
        },
      ],
    ]),
  },
};

export default codeModule;
