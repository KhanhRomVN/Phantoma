/**
 * ------------------------------------------------------------------
 * Prompt Builder
 * ------------------------------------------------------------------
 * Xây dựng system prompt và context cho LLM requests.
 * Chọn prompt module phù hợp theo feature và merge với system info.
 *
 * Main functions:
 * - buildPrompt()         : Build full prompt payload cho request
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Prompts ──
import {
  buildSystemPrompt,
  getPromptCapabilities,
  resolvePromptLength,
  resolveStyleCode,
} from './module_prompt.service';
import type { WorkflowAgentId } from '../types/workflow_agent.types';
import type { ToolFormatId } from '../types/tool_format.types';

// ── Services ──
import { electronWidgetBridge } from '@renderer/components/Widgets/Zen/shared/platform/electron-widget-bridge.service';
import { DEFAULT_TOOL_FORMAT } from '../registries/tool_format.registry';
import { getModuleService, getZenModule } from '../registries/module.registry';
import { getShallowTree } from '../utils/project_tree';
import { ProviderConnectionStore } from '../stores/provider_connection.store';

// ── Types ──
import type { AgentFeature } from '@renderer/components/Widgets/Zen/context/FeatureContext';

// ── Utils ──

// ─── Types ─────────────────────────────────────────────────────────────
export interface PromptBuilderOptions {
  content: string;
  isReq1: boolean;
  skipFirstRequestLogic: boolean;
  aiLanguage: string;
  treeView: string;
  workspace: string;
  files?: any[];
  userRequestCount: number;
  feature?: AgentFeature;
  /** Traffic context string (đã bọc sẵn <traffic_context> tag) — inject vào mọi request */
  trafficContext?: string;
  /** Filter context string (đã bọc sẵn <filter_context> tag) — inject vào mọi request */
  filterContext?: string;
  /** Enable Skill injection in system prompt */
  useSkillEnabled?: boolean;

  /** Enable Memory context injection */
  memoryEnabled?: boolean;
  /** Tool output format preference */
  toolFormat?: ToolFormatId;
  /** Current provider ID for conditional prompting */
  providerId?: string;
  /** Prompt length mode — controls which sections are included (Zen parity). */
  promptLengthMode?: 'none' | 'short' | 'medium' | 'long';
  /** System prompt mode (balanced/concise/thorough/fast) — controls AI behavior */
  systemPromptMode?: 'fast' | 'balanced' | 'thorough' | 'short' | 'none';
  /** Workflow agent ID — used as promptId for the owning module (Code or Recon) */
  workflowAgentId?: WorkflowAgentId | null;
  /** URL MCP (tunnel) khi provider gọi tool qua MCP — Code đưa vào system prompt */
  mcpEndpoint?: { url: string; connectorName?: string };
}

export class PromptBuilder {
  static async buildPrompt(options: PromptBuilderOptions): Promise<string> {
    const {
      content,
      isReq1,
      skipFirstRequestLogic,
      aiLanguage,
      treeView,
      workspace,
      files,
      feature,
      trafficContext,
      filterContext,
      useSkillEnabled = false,
      memoryEnabled = false,
      toolFormat = DEFAULT_TOOL_FORMAT,
      providerId,
      promptLengthMode: requestedPromptLengthMode,
      systemPromptMode: requestedSystemPromptMode,
      workflowAgentId,
      mcpEndpoint,
    } = options;
    const caps = getPromptCapabilities(feature ?? 'code', workflowAgentId ?? undefined);
    const promptLengthMode = resolvePromptLength(caps, requestedPromptLengthMode)
      .value as NonNullable<typeof options.promptLengthMode>;
    const systemPromptMode = resolveStyleCode(caps, requestedSystemPromptMode).value as NonNullable<
      typeof options.systemPromptMode
    >;

    let systemPrompt = '';
    let projectContextStr = '';
    let attachedContextStr = '';
    const trafficContextStr = trafficContext ? `\n\n${trafficContext}` : '';
    const filterContextStr = filterContext ? `\n\n${filterContext}` : '';

    // Build system prompt for first request
    if (isReq1) {
      systemPrompt = await this.buildSystemPrompt(
        aiLanguage,
        feature,
        {
          useSkillEnabled,
          memoryEnabled,
          toolFormat,
          providerId,
          promptLengthMode,
          systemPromptMode,
          workflowAgentId,
          mcpEndpoint,
        },
        workspace,
      );

      const isNoPrompt = promptLengthMode === 'none';

      if (!isNoPrompt) {
        if (memoryEnabled) {
          const memorySection = await this.buildMemorySection();
          systemPrompt += memorySection;
        }

        if (feature === 'code' && (!workflowAgentId || workflowAgentId === 'orchestrator')) {
          const loadOrchestratorTaskContext = getModuleService(
            'code',
            'loadOrchestratorTaskContext',
          );
          if (loadOrchestratorTaskContext) systemPrompt += await loadOrchestratorTaskContext();
        }
      }

      projectContextStr = this.buildProjectContext(treeView, workspace);
    }

    // Build attached context
    if (files && files.length > 0) {
      attachedContextStr = await this.buildAttachedContext(files);
      // Append selected skills content if present in files
      const skillsSection = await this.buildSelectedSkillsSection(files);
      attachedContextStr += skillsSection;
    }

    // Build full content
    // Detect tool results to avoid wrapping them in user-message tags
    const trimmedContent = content.trim();
    const isToolResult =
      trimmedContent.startsWith('Output:') || /^\[.+?\] Result:/.test(trimmedContent);

    const fullContent =
      skipFirstRequestLogic || isToolResult
        ? content
        : `## User Message\n<user-message>\n${content}\n</user-message>`;

    // Tool format instruction
    const toolFormatInstruction = this.getToolFormatInstruction(toolFormat);

    // Combine all parts
    const promptPayload = isReq1
      ? `${systemPrompt}${projectContextStr}${attachedContextStr}${trafficContextStr}${filterContextStr}${toolFormatInstruction}\n\n${fullContent}`
      : `${attachedContextStr}${trafficContextStr}${filterContextStr}${toolFormatInstruction}\n\n${fullContent}`;

    return promptPayload.trim();
  }

  static async buildSystemPromptText(
    options: Pick<
      PromptBuilderOptions,
      | 'aiLanguage'
      | 'workspace'
      | 'feature'
      | 'useSkillEnabled'
      | 'memoryEnabled'
      | 'toolFormat'
      | 'providerId'
      | 'promptLengthMode'
      | 'systemPromptMode'
      | 'workflowAgentId'
      | 'mcpEndpoint'
    >,
  ): Promise<string> {
    const {
      aiLanguage,
      workspace,
      feature,
      useSkillEnabled = false,
      memoryEnabled = false,
      toolFormat = DEFAULT_TOOL_FORMAT,
      providerId,
      workflowAgentId,
      mcpEndpoint,
    } = options;
    const caps = getPromptCapabilities(feature ?? 'code', workflowAgentId ?? undefined);
    const promptLengthMode = resolvePromptLength(caps, options.promptLengthMode)
      .value as NonNullable<PromptBuilderOptions['promptLengthMode']>;
    const systemPromptMode = resolveStyleCode(caps, options.systemPromptMode)
      .value as NonNullable<PromptBuilderOptions['systemPromptMode']>;

    let systemPrompt = await this.buildSystemPrompt(
      aiLanguage,
      feature,
      {
        useSkillEnabled,
        memoryEnabled,
        toolFormat,
        providerId,
        promptLengthMode,
        systemPromptMode,
        workflowAgentId,
        mcpEndpoint,
      },
      workspace,
    );

    if (promptLengthMode !== 'none') {
      if (memoryEnabled) systemPrompt += await this.buildMemorySection();
      if (feature === 'code' && (!workflowAgentId || workflowAgentId === 'orchestrator')) {
        const loadOrchestratorTaskContext = getModuleService('code', 'loadOrchestratorTaskContext');
        if (loadOrchestratorTaskContext) systemPrompt += await loadOrchestratorTaskContext();
      }
    }
    return systemPrompt.trim();
  }

  private static getToolFormatInstruction(_format: ToolFormatId): string {
    // Tool format instruction is already embedded in the system prompt (code/mode-config.ts)
    // No need to inject it again here
    return '';
  }

  private static async buildSystemPrompt(
    aiLanguage: string,
    feature?: AgentFeature,
    overrides?: {
      useSkillEnabled?: boolean;
      memoryEnabled?: boolean;
      toolFormat?: ToolFormatId;
      providerId?: string;
      promptLengthMode?: 'none' | 'short' | 'medium' | 'long';
      systemPromptMode?: 'fast' | 'balanced' | 'thorough' | 'short' | 'none';
      workflowAgentId?: WorkflowAgentId | null;
      mcpEndpoint?: { url: string; connectorName?: string };
    },
    _workspace?: string,
  ): Promise<string> {
    let systemInfo: any = {
      os: 'Unknown OS',
      ide: 'Zen IDE',
      shell: 'unknown',
      homeDir: '~',
      cwd: '.',
      language: aiLanguage,
      maxFilesPerSession: 3,
    };

    try {
      const fetchedInfo = await electronWidgetBridge.getSystemInfo();
      if (fetchedInfo?.data) {
        systemInfo = {
          ...systemInfo,
          ...fetchedInfo.data,
          language: aiLanguage,
          maxFilesPerSession: 3,
        };
      }
    } catch (e) {
      console.warn('[PromptBuilder] Failed to fetch system info:', e);
    }

    // Load branch tasks for Code module
    if (feature === 'code' || !feature) {
      try {
        const loadBranchTasks = getModuleService('code', 'loadBranchTasks');
        const branchTasks = loadBranchTasks ? await loadBranchTasks() : [];
        if (branchTasks.length > 0) systemInfo.branchTasks = branchTasks;
      } catch (e) {
        console.warn('[PromptBuilder] Failed to load branch tasks:', e);
      }
    }

    const effectiveLang = aiLanguage;

    if (overrides?.promptLengthMode === 'none') return '';

    // Build system prompt using new API
    const promptConfig = {
      language: effectiveLang,
      systemInfo,
      promptLengthMode: overrides?.promptLengthMode ?? 'long',
      toolFormat: overrides?.toolFormat ?? DEFAULT_TOOL_FORMAT,
      mode: overrides?.systemPromptMode ?? 'balanced',
      mcpEndpoint: overrides?.mcpEndpoint,
      connectionType: ProviderConnectionStore.get(overrides?.providerId),
      mcpToolNames:
        ProviderConnectionStore.get(overrides?.providerId) === 'mcp'
          ? getZenModule(feature ?? 'code')?.getMcpToolNames?.()
          : undefined,
      // ASSUMED: providerId của ChatGPT MCP bắt đầu bằng 'chatgpt-mcp'
      projectId: overrides?.providerId?.startsWith('chatgpt-mcp')
        ? (getZenModule(feature ?? 'code')?.getConversationScope?.() ?? undefined)
        : undefined,
    };

    const moduleId = feature ?? 'code';
    const promptId = overrides?.workflowAgentId ?? undefined;
    let systemPrompt = buildSystemPrompt(moduleId, promptId, promptConfig);

    // ── Skill Activation ────────────────────────────────────────────────
    if (overrides?.useSkillEnabled) {
      // TODO: Integrate with Marketplace service for dynamic skill listing.
      const skillsHint = `\n\n## Active Skills\nSpecialized capabilities are enabled. Follow any <skill_instructions> provided in the context strictly.`;
      systemPrompt += skillsHint;
    }

    return systemPrompt;
  }

  private static async buildMemorySection(): Promise<string> {
    return '';
  }

  /**
   * [DISABLED] Nội dung SKILL.md của các skill người dùng chọn.
   * TODO: Re-enable when skillInstall.service is available.
   */
  private static async buildSelectedSkillsSection(_files: any[]): Promise<string> {
    return '';
  }

  private static buildProjectContext(treeView: string, workspace: string): string {
    let projectContextStr = '';

    if (treeView && treeView.trim()) {
      projectContextStr += `\n\n## Project Structure\n\`\`\`\n${getShallowTree(treeView)}\n\`\`\``;
    }
    if (workspace && workspace.trim()) {
      projectContextStr += `\n\n## WORKSPACE EXPERIENCE (workspace.md)\n\`\`\`\n${workspace}\n\`\`\``;
    }

    return projectContextStr;
  }

  private static async buildAttachedContext(files: any[]): Promise<string> {
    const attachedItems = files.filter(
      (f: any) =>
        f.id?.startsWith('attached-') ||
        f.id?.startsWith('rule-') ||
        f.id?.startsWith('terminal-') ||
        f.id?.startsWith('snippet-') ||
        f.id?.startsWith('external-'),
    );

    if (attachedItems.length === 0) return '';

    let attachedContextStr = '\n\n## Attached Context\n';

    const fileItems = attachedItems.filter((f: any) => f.type === 'file');
    const folderItems = attachedItems.filter((f: any) => f.type === 'folder');
    const terminalItems = attachedItems.filter((f: any) => f.type === 'terminal');
    const snippetItems = attachedItems.filter((f: any) => f.type === 'text-snippet');
    const externalItems = attachedItems.filter((f: any) => f.type === 'external');

    if (fileItems.length > 0) {
      attachedContextStr += '\n### Files\n';
      fileItems.forEach((f: any) => {
        attachedContextStr += `- ${f.path}\n`;
      });
    }

    if (folderItems.length > 0) {
      attachedContextStr += '\n### Folders (Tree Structure)\n';
      for (const f of folderItems) {
        const requestId = `folder-tree-${Date.now()}-${Math.random()}`;
        const treeData: any = await new Promise((resolve) => {
          const timeoutId = setTimeout(() => resolve(null), 3000);
          const handler = (event: MessageEvent) => {
            const msg = event.data;
            if (msg.command === 'getFolderTreeResult' && msg.requestId === requestId) {
              clearTimeout(timeoutId);
              window.removeEventListener('message', handler);
              resolve(msg.tree);
            }
          };
          window.addEventListener('message', handler);
          electronWidgetBridge.postMessage({
            command: 'getFolderTree',
            requestId,
            path: f.path,
          });
        });
        attachedContextStr += `#### ${f.path}\n\`\`\`\n${treeData || 'Error fetching tree structure'}\n\`\`\`\n`;
      }
    }

    if (terminalItems.length > 0) {
      attachedContextStr += '\n### Terminals\n';
      terminalItems.forEach((f: any) => {
        attachedContextStr += `- terminal_id: ${f.path}\n`;
      });
    }

    if (snippetItems.length > 0) {
      attachedContextStr += '\n### Text Snippets\n';
      snippetItems.forEach((f: any, index: number) => {
        attachedContextStr += `#### Snippet[${index + 1}] (${f.lineCount || 0} lines)\n\`\`\`\n${f.content || ''}\n\`\`\`\n`;
      });
    }

    if (externalItems.length > 0) {
      attachedContextStr += '\n### External Files\n';
      externalItems.forEach((f: any) => {
        attachedContextStr += `#### ${f.path}\n\`\`\`\n${f.content || ''}\n\`\`\`\n`;
      });
    }

    return attachedContextStr;
  }
}
