/**
 * ------------------------------------------------------------------
 * ConversationService
 * ------------------------------------------------------------------
 * Quản lý persist conversations qua IPC (Electron main). Thư mục lưu do
 * main chọn theo moduleId, xem header của ConversationStorage.ts.
 *
 * Main functions:
 * - list()             : Lấy danh sách conversation IDs
 * - get()              : Load 1 conversation
 * - save()             : Lưu conversation
 * - delete()           : Xóa 1 conversation
 * - deleteAll()        : Xóa tất cả conversations
 * - addMessage()       : Thêm message vào conversation
 * - updateTokenUsage() : Cập nhật token usage
 * ------------------------------------------------------------------
 */

import { ipcService } from '@renderer/services/ipc.service';
import { getCurrentProject, getWorkspaceRoot } from '../platform/code-project.adapter';
import { WorkflowAgentId } from '../../features/chat/types/agent/workflow_agent.types';
import { type ToolFormat } from '@renderer/widgets/Zen/features/chat/types/tool/tool_format.types';
import { Message } from '@renderer/widgets/Zen/features/chat/types/chat/message.types';
import { ConversationCache } from '@renderer/widgets/Zen/features/chat/stores/conversation_cache.store';
import { ChatSession } from '@renderer/widgets/Zen/features/chat/types/chat/chat.types';
import { ProviderConnectionTypeStore } from '@renderer/widgets/Zen/features/chat/stores/provider_connection_type.store';
import { getModuleIdFromContext } from '@renderer/widgets/Zen/features/chat/services/conversation_context.service';

function getConversationAPI(): any {
  const api = (typeof window !== 'undefined' && ipcService) || null;
  if (!api || typeof api.invoke !== 'function') {
    // Dev-mode silent warn — chỉ log 1 lần mỗi phiên để tránh spam console
    if (!(getConversationAPI as any)._warned) {
      (getConversationAPI as any)._warned = true;
      console.warn(
        '[ConversationService] ipcService unavailable — running in dev/browser mode. Persistence disabled.',
      );
    }
    return null;
  }
  return api;
}

export function getWorkspaceFolderPath(): string | null {
  const p = (window as any).__zenWorkspaceFolderPath;
  if (typeof p === 'string' && p.length > 0) return p;

  try {
    const root = getWorkspaceRoot(getCurrentProject());
    if (root) {
      (window as any).__zenWorkspaceFolderPath = root;
      return root;
    }
  } catch {
    // ignore
  }
  return null;
}

// TYPES
export interface ConversationData {
  conversationId: string;
  providerConversationId?: string;
  connectionType?: string;
  messages: Array<{
    id: string;
    role: 'user' | 'assistant' | 'system' | 'tool';
    content: string;
    timestamp: number;
    tokenUsage?: number;
    conversationId?: string;
    providerId?: string;
    modelId?: string;
    accountId?: string;
    isError?: boolean;
  }>;
  toolOutputs?: Record<
    string,
    {
      output: string;
      isError: boolean;
      terminalId?: string;
    }
  >;
  questionAnswers?: Record<string, string>;
  singleLineReviewActions?: Record<string, any>;
  conversationFileStats?: {
    totalFiles: number;
    totalAdditions: number;
    totalDeletions: number;
    responseNumber?: number;
  };
  conversationOverrides?: {
    useSkillEnabled?: boolean;
    toolFormat?: 'xml' | 'json';
    workflowAgentId?: WorkflowAgentId | null;
  };
  workflowAgentId?: WorkflowAgentId | null;
  folderPath?: string | null;
  createdAt: number;
  lastModified: number;
}

export function generateConversationId(): string {
  return `conv_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
}

export function generateMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
}

function resolveFolderPath(folderPath?: string | null): string | null {
  if (folderPath) return folderPath;
  return getWorkspaceFolderPath();
}

export const ConversationService = {
  save: async (
    moduleId: string,
    conversationId: string,
    data: ConversationData,
    folderPath?: string | null,
  ): Promise<void> => {
    const api = getConversationAPI();
    if (!api) return;
    return api.invoke('conversation:save', {
      moduleId,
      conversationId,
      data,
      folderPath: resolveFolderPath(folderPath),
    });
  },

  /**
   * Get a conversation
   */
  get: async (
    moduleId: string,
    conversationId: string,
    folderPath?: string | null,
  ): Promise<ConversationData | null> => {
    const api = getConversationAPI();
    if (!api) return null;
    const data = await api.invoke('conversation:get', {
      moduleId,
      conversationId,
      folderPath: resolveFolderPath(folderPath),
    });
    return data;
  },

  /**
   * List all conversation IDs for a module
   */
  list: async (moduleId: string, folderPath?: string | null): Promise<string[]> => {
    const api = getConversationAPI();
    if (!api) return [];
    return api.invoke('conversation:list', {
      moduleId,
      folderPath: resolveFolderPath(folderPath),
    });
  },

  /**
   * Delete a conversation
   */
  delete: async (
    moduleId: string,
    conversationId: string,
    folderPath?: string | null,
  ): Promise<void> => {
    const api = getConversationAPI();
    if (!api) return;
    return api.invoke('conversation:delete', {
      moduleId,
      conversationId,
      folderPath: resolveFolderPath(folderPath),
    });
  },

  /**
   * Delete all conversations for a module
   */
  deleteAll: async (moduleId: string, folderPath?: string | null): Promise<void> => {
    const api = getConversationAPI();
    if (!api) return;
    return api.invoke('conversation:deleteAll', {
      moduleId,
      folderPath: resolveFolderPath(folderPath),
    });
  },

  /**
   * Create a new conversation with initial message
   */
  create: async (
    moduleId: string,
    initialMessage?: string,
  ): Promise<{ conversationId: string; data: ConversationData }> => {
    const conversationId = generateConversationId();
    const now = Date.now();

    const data: ConversationData = {
      conversationId,
      messages: initialMessage
        ? [
            {
              id: generateMessageId(),
              role: 'user',
              content: initialMessage,
              timestamp: now,
            },
          ]
        : [],
      createdAt: now,
      lastModified: now,
    };

    await ConversationService.save(moduleId, conversationId, data);
    return { conversationId, data };
  },

  /**
   * Add a message to an existing conversation
   */
  addMessage: async (
    moduleId: string,
    conversationId: string,
    role: 'user' | 'assistant' | 'system' | 'tool',
    content: string,
    tokenUsage?: number,
    providerConversationId?: string,
  ): Promise<ConversationData | null> => {
    const data = await ConversationService.get(moduleId, conversationId);
    if (!data) return null;

    const message = {
      id: generateMessageId(),
      role,
      content,
      timestamp: Date.now(),
      tokenUsage,
      conversationId: providerConversationId,
    };

    data.messages.push(message);
    data.lastModified = Date.now();

    await ConversationService.save(moduleId, conversationId, data);
    return data;
  },

  /**
   * Update tool outputs for a conversation
   */
  updateToolOutputs: async (
    moduleId: string,
    conversationId: string,
    toolOutputs: Record<
      string,
      {
        output: string;
        isError: boolean;
        terminalId?: string;
      }
    >,
  ): Promise<ConversationData | null> => {
    const data = await ConversationService.get(moduleId, conversationId);
    if (!data) return null;

    data.toolOutputs = {
      ...(data.toolOutputs || {}),
      ...toolOutputs,
    };
    data.lastModified = Date.now();

    await ConversationService.save(moduleId, conversationId, data);
    return data;
  },

  /**
   * Update question answers for a conversation
   */
  updateQuestionAnswers: async (
    moduleId: string,
    conversationId: string,
    questionAnswers: Record<string, string>,
  ): Promise<ConversationData | null> => {
    const data = await ConversationService.get(moduleId, conversationId);
    if (!data) return null;

    data.questionAnswers = {
      ...(data.questionAnswers || {}),
      ...questionAnswers,
    };
    data.lastModified = Date.now();

    await ConversationService.save(moduleId, conversationId, data);
    return data;
  },

  /**
   * Update conversation file stats
   */
  updateFileStats: async (
    moduleId: string,
    conversationId: string,
    stats: {
      totalFiles: number;
      totalAdditions: number;
      totalDeletions: number;
      responseNumber?: number;
    },
  ): Promise<ConversationData | null> => {
    const data = await ConversationService.get(moduleId, conversationId);
    if (!data) return null;

    data.conversationFileStats = stats;
    data.lastModified = Date.now();

    await ConversationService.save(moduleId, conversationId, data);
    return data;
  },
};

const STORAGE_PREFIX = 'zen-chat';


export const getConversationKey = (
  sessionId: number,
  folderPath: string | null,
  conversationId: string,
): string => {
  const folderPart = folderPath ? folderPath.replace(/[/\\]/g, '_') : 'global';
  return `${STORAGE_PREFIX}:${sessionId}:${folderPart}:${conversationId}`;
};

export const saveConversation = async (
  sessionId: number,
  folderPath: string | null,
  messages: Message[],
  conversationId?: string,
  _currentChat?: ChatSession,
  skipTimestampUpdate?: boolean,
  _title?: string,
  backendConversationId?: string,
  toolOutputs?: Record<string, { output: string; isError: boolean; terminalId?: string }>,
  conversationFileStats?: {
    totalFiles: number;
    totalAdditions: number;
    totalDeletions: number;
  },
  skipSave: boolean = false,
  conversationOverrides?: {
    useSkillEnabled?: boolean;
    toolFormat?: ToolFormat;
    workflowAgentId?: string | null;
  },
): Promise<string> => {
  try {
    const convId = conversationId || Date.now().toString();
    const moduleId = getModuleIdFromContext(sessionId, folderPath);


    // Đọc bản đã lưu để giữ metadata cũ (createdAt/title/usage...)
    let existing: ConversationData | null = null;
    const cached = ConversationCache.get(convId);
    try {
      existing = await ConversationService.get(moduleId, convId, folderPath);
    } catch (error) {
      console.warn('[ConversationService] cannot read old record, saving with defaults', convId, error);
    }

    const messagesToSave = messages.map((m) => ({ ...m })) as ConversationData['messages'];

    const mergedToolOutputs =
      toolOutputs && Object.keys(toolOutputs).length > 0
        ? { ...(existing?.toolOutputs ?? cached?.toolOutputs ?? {}), ...toolOutputs }
        : existing?.toolOutputs ?? cached?.toolOutputs ?? undefined;

    const resolvedUseSkillEnabled =
      conversationOverrides?.useSkillEnabled ??
      (existing as any)?.conversationOverrides?.useSkillEnabled;
    const resolvedToolFormat =
      conversationOverrides?.toolFormat ??
      ((existing as any)?.conversationOverrides?.toolFormat as ToolFormat | undefined);

    const now = Date.now();
    const data: ConversationData = {
      conversationId: convId,
      // Electron: conversationId phía backend/provider
      providerConversationId:
        backendConversationId ||
        (existing?.providerConversationId ?? undefined),
      connectionType:
        ProviderConnectionTypeStore.get(
          [...messages].reverse().find((m) => m.providerId)?.providerId,
        ) ??
        (existing?.connectionType as string | undefined) ??
        'openai',
      messages: messagesToSave,
      toolOutputs: mergedToolOutputs,
      conversationFileStats:
        conversationFileStats ||
        (existing?.conversationFileStats as ConversationData['conversationFileStats']),
      conversationOverrides: {
        useSkillEnabled: resolvedUseSkillEnabled,
        toolFormat: resolvedToolFormat as 'xml' | 'json' | undefined,
        workflowAgentId: (conversationOverrides?.workflowAgentId ??
          (existing?.conversationOverrides?.workflowAgentId ?? null)) as WorkflowAgentId | null,
      },
      workflowAgentId: (conversationOverrides?.workflowAgentId ??
        (existing?.workflowAgentId ?? null)) as WorkflowAgentId | null,
      folderPath,
      createdAt:
        ((existing as any)?.metadata?.createdAt as number | undefined) ?? now,
      lastModified: skipTimestampUpdate
        ? ((existing as any)?.metadata?.lastModified as number | undefined) ?? now
        : now,
    };

    if (!skipSave) {
      await ConversationService.save(moduleId, convId, data, folderPath);
    }

    // Cache theo source (restore đọc từ cache trước khi gọi IPC)
    ConversationCache.set(convId, {
      messages: messagesToSave as any,
      conversationId: convId,
      backendConversationId:
        backendConversationId ||
        (existing?.providerConversationId ?? undefined),
      toolOutputs: mergedToolOutputs,
      conversationFileStats:
        conversationFileStats ||
        (existing?.conversationFileStats as ConversationData['conversationFileStats']),
    });
    return convId;
  } catch (error) {
    console.error(`[ConversationService] ❌ Error saving conversation:`, error);
    return '';
  }
};

export const deleteConversation = async (
  conversationId?: string,
  sessionId?: number,
  folderPath?: string | null,
): Promise<boolean> => {
  if (!conversationId) return false;

  try {
    const moduleId = getModuleIdFromContext(sessionId || -1, folderPath || null);

    // Delete from cache
    ConversationCache.delete(conversationId);

    // Delete theo moduleId qua IPC
    await ConversationService.delete(moduleId, conversationId, folderPath);

    return true;
  } catch (error) {
    console.error('[ConversationService][deleteConversation] Error:', error);
    return false;
  }
};

export default ConversationService;
