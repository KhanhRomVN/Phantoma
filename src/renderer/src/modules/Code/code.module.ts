/**
 * ------------------------------------------------------------------
 * Code Module Definition
 * ------------------------------------------------------------------
 * Định nghĩa và đăng ký Code module vào Zen: các formatter hiển thị,
 * checker trạng thái/mutation, executor, parser, renderer của tool
 * và system prompt cho từng loại agent.
 *
 * Main constants:
 * - codeModule : ZenModule chứa tagRegistry, executors, parsers, renderers, prompts
 *
 * Main functions:
 * - bypass() : Lấy cờ bypassIgnore từ ExecutorOptions
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
// ── Services ──
import {
  formatCodeAction,
  formatCodeCompletedTooltip,
} from './agent/services/tool-display-formatters';
import { checkCodeToolStatus } from './agent/services/tool-status-checker';
import {
  checkCodeToolCollapse,
  checkCodeToolDanger,
  formatCodeToolForMarkdown,
} from './agent/services/tool-behaviors';
import { transformCodeToolOutput } from './agent/services/tool-output-transformer';
import { formatCodeToolOutput } from './agent/services/tool-output-formatter';
import {
  checkCodeToolMutation,
  extractCodeFilePath,
  checkCodeSingleLineReview,
  calculateCodeDiff,
} from './agent/services/tool-mutations';
import { extractCodeRawContentDiff } from './agent/services/raw-content-diff';

// ── Utils ──
import { ZenModule } from '@renderer/modules/Code/shared/zen/zen-bridge';
import type { McpToolDefinition } from '@renderer/components/Widgets/Zen/features/chat/types/zen_module.types';
import { CODE_TAG_REGISTRY } from './agent/tag-registry';
import { getActiveMcpToolNames } from './agent/mcp-tool-sets';
import { CAPABILITIES as CODE_CAPABILITIES } from './agent/prompts/code/config';
import { CAPABILITIES as ORCHESTRATOR_CAPABILITIES } from './agent/prompts/orchestrator/config';
import { CAPABILITIES as PLANNER_CAPABILITIES } from './agent/prompts/planner/config';
import { CAPABILITIES as EXECUTOR_CAPABILITIES } from './agent/prompts/executor/config';
import { CAPABILITIES as REVIEWER_CAPABILITIES } from './agent/prompts/reviewer/config';
import { CAPABILITIES as TESTER_CAPABILITIES } from './agent/prompts/tester/config';
import { DeleteFileRenderer, executeDeleteFile, parseDeleteFile } from './agent/tools/delete-file';
import { FindFilesRenderer, executeFindFiles, parseFindFiles } from './agent/tools/find-files';

import { GrepRenderer, executeGrep, parseGrep } from './agent/tools/grep';
import { ListFilesRenderer, executeListFiles, parseListFiles } from './agent/tools/list-files';
import { ReadFileRenderer, executeReadFile, parseReadFile } from './agent/tools/read-file';
import { ReadMemoryRenderer, executeReadMemory, parseReadMemory } from './agent/tools/read-memory';
import { ReadSkillRenderer, executeReadSkill, parseReadSkill } from './agent/tools/read-skill';
import { ListAgentsRenderer, executeListAgents, parseListAgents } from './agent/tools/list-agents';
import {
  CreateAgentRenderer,
  executeCreateAgent,
  parseCreateAgent,
} from './agent/tools/create-agent';
import {
  SendMessageRenderer,
  executeSendMessage,
  parseSendMessage,
} from './agent/tools/send-message';
import {
  DeleteAgentRenderer,
  executeDeleteAgent,
  parseDeleteAgent,
} from './agent/tools/delete-agent';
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
  UpdateMemoryRenderer,
  executeUpdateMemory,
  parseUpdateMemory,
} from './agent/tools/update-memory';
import {
  WriteToFileRenderer,
  executeWriteToFile,
  parseWriteToFile,
} from './agent/tools/write-to-file';
import { SecurityValidator } from './shared/utils/security.util';
import { useCodeStore } from './shared/stores/code.store';
import { useDesignStore } from './features/design/stores/design.store';
import {
  CODE_SHOW_EXPLORER_EVENT,
  registerOpenFileHandler,
} from '@renderer/services/open-file.service';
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
  buildPromptForMode as buildCodePrompt,
  combinePromptsForMode,
  buildToolFormatReminder as buildCodeToolFormatReminder,
  type ToolFormat as CodeToolFormat,
} from './agent/prompts/code';
import { buildOrchestratorPrompt } from './agent/prompts/orchestrator';
import { buildPlannerPrompt } from './agent/prompts/planner';
import { buildExecutorPrompt } from './agent/prompts/executor';
import { buildReviewerPrompt } from './agent/prompts/reviewer';
import { buildTesterPrompt } from './agent/prompts/tester';
import { registerActionDisplayFormatter } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { registerCompletedTooltipFormatter } from '@renderer/modules/Code/shared/zen/zen-bridge';
import {
  registerToolCollapseChecker,
  registerToolDangerChecker,
  registerToolMarkdownFormatter,
  registerToolOutputTransformer,
} from '@renderer/modules/Code/shared/zen/zen-bridge';
import { registerToolStatusChecker } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { registerToolOutputFormatter } from '@renderer/modules/Code/shared/zen/zen-bridge';
import {
  registerDiffCalculator,
  registerFilePathExtractor,
  registerMutationChecker,
  registerRawContentDiffExtractor,
  registerSingleLineReviewChecker,
} from '@renderer/modules/Code/shared/zen/zen-bridge';
import { registerStreamingTool } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { ExecutorOptions } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ─── Functions ───────────────────────────────────────────────────────────────
const bypass = (o?: ExecutorOptions) => o?.bypassIgnore ?? false;

setRunCommandValidator((command: string) => SecurityValidator.validateCommand(command));

// Register Code module display formatters
registerActionDisplayFormatter('code', formatCodeAction);
registerCompletedTooltipFormatter(formatCodeCompletedTooltip);

// Register Code module tool status checker
registerToolStatusChecker(checkCodeToolStatus);

// Register Code module tool behaviors
registerToolCollapseChecker(checkCodeToolCollapse);
registerToolDangerChecker(checkCodeToolDanger);
registerToolMarkdownFormatter(formatCodeToolForMarkdown);
registerToolOutputTransformer(transformCodeToolOutput);
registerToolOutputFormatter(formatCodeToolOutput);

// Register streaming tools (handle output via IPC, not direct storage)
registerStreamingTool('run_command');

// Register Code module mutation behaviors
registerMutationChecker(checkCodeToolMutation);
registerFilePathExtractor(extractCodeFilePath);
registerSingleLineReviewChecker(checkCodeSingleLineReview);
registerDiffCalculator(calculateCodeDiff);
registerRawContentDiffExtractor(extractCodeRawContentDiff);

registerOpenFileHandler((path, name, position) => {
  const state = useCodeStore.getState();
  const sessionId = state.activeWorkspaceSessionId;
  if (!sessionId) return false;
  state.requestOpenFile(sessionId, path, name, position);
  return true;
});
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
  getMcpToolNames: getActiveMcpToolNames,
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
    useActiveDesignId: () => useDesignStore((s) => s.activeDesignId),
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

    loadOrchestratorTaskContext: async () =>
      (
        await import('./agent/services/orchestrator-task-context.service')
      ).loadOrchestratorTaskContext(),
    loadBranchTasks: async () => {
      const { taskService } = await import('./features/tasks/services/task.service');
      const codeState = useCodeStore.getState();
      const currentProject = codeState.projects.find((p) => p.id === codeState.currentProjectId);
      if (!currentProject?.path || !currentProject.branches) return [];
      const sessionId = codeState.activeWorkspaceSessionId;
      const branchName = currentProject.branches.find((b) =>
        b.sessions?.some((s) => s.id === sessionId),
      )?.name;
      if (!branchName) return [];
      const allTasks = await taskService.list(currentProject.path);
      return allTasks
        .filter((t) => !t.archived && t.branchName === branchName && t.status !== 'done')
        .map((t) => ({
          id: t.id,
          title: t.title,
          status: t.status as 'todo' | 'progress' | 'review' | 'done',
          priority: t.priority,
          startDate: t.startDate,
          startTime: t.startTime,
          endDate: t.endDate,
          endTime: t.endTime,
        }));
    },
  },
  capabilities: {
    multiAgent: true,
  },
  executors: {
    read_file: async (a, c, o) =>
      (await executeReadFile(a.params, bypass(o), c.folderPath))?.output || null,
    write_to_file: async (a, c, o) =>
      executeWriteToFile(a.params, bypass(o), c.conversationIdRef?.current, (a as any).actionId),
    replace_in_file: async (a, c, o) =>
      executeReplaceInFile(a.params, bypass(o), c.conversationIdRef?.current, (a as any).actionId),

    list_files: async (a, c, o) => executeListFiles(a.params, bypass(o), c.folderPath),
    find_files: async (a) => (await executeFindFiles(a.params))?.output || null,
    delete_file: async (a) => executeDeleteFile(a.params),
    grep: async (a) => executeGrep(a.params),
    move_file: async (a) => executeMoveFile(a.params),
    run_command: async (a, ctx) => executeRunCommand(a, ctx),

    read_memory: async () => executeReadMemory(),
    update_memory: async (a) => executeUpdateMemory(a.params || {}),
    read_skill: async (a) => executeReadSkill(a.params || {}),
    list_agents: async () => executeListAgents(),
    create_agent: async (a) => executeCreateAgent(a.params),
    send_message: async (a, ctx) => executeSendMessage(a.params, ctx),
    delete_agent: async (a) => executeDeleteAgent(a.params),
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

    read_memory: parseReadMemory,
    update_memory: parseUpdateMemory,
    read_skill: parseReadSkill,
    list_agents: parseListAgents,
    create_agent: parseCreateAgent,
    send_message: parseSendMessage,
    delete_agent: parseDeleteAgent,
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

    read_memory: ReadMemoryRenderer,
    update_memory: UpdateMemoryRenderer,
    read_skill: ReadSkillRenderer,

    write_to_file: WriteToFileRenderer,
    replace_in_file: ReplaceInFileRenderer,
    run_command: RunCommandRenderer,

    list_agents: ListAgentsRenderer,
    create_agent: CreateAgentRenderer,
    send_message: SendMessageRenderer,
    delete_agent: DeleteAgentRenderer,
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
          buildPrompt: (config: any) => buildCodePrompt(config, config.mode ?? 'balanced'),
          buildToolFormatReminder: (format) =>
            buildCodeToolFormatReminder(format as CodeToolFormat),
        },
      ],
      [
        'orchestrator',
        {
          getCapabilities: () => ORCHESTRATOR_CAPABILITIES,
          buildPrompt: buildOrchestratorPrompt,
          buildToolFormatReminder: (format) =>
            buildCodeToolFormatReminder(format as CodeToolFormat),
        },
      ],
      [
        'planner',
        {
          getCapabilities: () => PLANNER_CAPABILITIES,
          buildPrompt: buildPlannerPrompt,
          buildToolFormatReminder: (format) =>
            buildCodeToolFormatReminder(format as CodeToolFormat),
        },
      ],
      [
        'executor',
        {
          getCapabilities: () => EXECUTOR_CAPABILITIES,
          buildPrompt: buildExecutorPrompt,
          buildToolFormatReminder: (format) =>
            buildCodeToolFormatReminder(format as CodeToolFormat),
        },
      ],
      [
        'reviewer',
        {
          getCapabilities: () => REVIEWER_CAPABILITIES,
          buildPrompt: buildReviewerPrompt,
          buildToolFormatReminder: (format) =>
            buildCodeToolFormatReminder(format as CodeToolFormat),
        },
      ],
      [
        'tester',
        {
          getCapabilities: () => TESTER_CAPABILITIES,
          buildPrompt: buildTesterPrompt,
          buildToolFormatReminder: (format) =>
            buildCodeToolFormatReminder(format as CodeToolFormat),
        },
      ],
    ]),
  },
};
