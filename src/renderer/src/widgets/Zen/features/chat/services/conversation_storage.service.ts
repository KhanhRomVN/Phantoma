/**
 * ------------------------------------------------------------------
 * Conversation Service
 * ------------------------------------------------------------------
 * Lưu và xoá hội thoại, kèm helper tạo key.
 *
 * Đồng bộ từ Zen VSCode kèm adaptation electron:
 * - Chữ ký saveConversation() theo source (các hook port gọi theo thứ
 *   tự tham số này).
 * - Persistence: source dùng window.storage (API webview VSCode) với
 *   key phẳng zen-chat:* — electron lưu theo moduleId qua
 *   ConversationService IPC (conversation:save/get/delete) để history
 *   và các module đọc được như kiến trúc hiện hành.
 * - Không postMessage saveConversationState (electron cũ đã bỏ: gây
 *   duplicate folder "unknown" do thiếu moduleId trong payload).
 *
 * Main functions:
 * - getConversationKey() : Tạo key định danh hội thoại
 * - saveConversation()   : Lưu hội thoại (merge metadata bản cũ)
 * - deleteConversation() : Xoá hội thoại qua IPC theo moduleId
 * ------------------------------------------------------------------
 */

import { type ToolFormat } from '@renderer/widgets/Zen/features/chat/types/tool/tool_format.types';
import { type WorkflowAgentId } from '@renderer/widgets/Zen/features/chat/types/agent/workflow_agent.types';
import { electronWidgetBridge } from '@renderer/widgets/Zen/shared/platform/electron-widget-bridge.service';
import { Message } from '../types/chat/message.types';
import { ConversationCache } from '../stores/conversation_cache.store';
import { ChatSession } from '../types/chat/chat.types';
import { ProviderConnectionTypeStore } from '../stores/provider_connection_type.store';
import { ConversationService, type ConversationData } from '@renderer/widgets/Zen/shared/conversations/conversation-storage.service';
import { getModuleIdFromContext } from './conversation_context.service';

const STORAGE_PREFIX = 'zen-chat';

interface ChatMetadata {
  id: string;
  sessionId: number;
  folderPath: string | null;
  title: string;
  lastModified: number;
  messageCount: number;
  createdAt: number;
  totalRequests: number;
  totalTokenUsage: number;
  useSkillEnabled?: boolean;
  toolFormat?: ToolFormat;
  workflowAgentId?: string | null;
  connectionType?: string;
}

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
  currentChat?: ChatSession,
  skipTimestampUpdate?: boolean,
  title?: string,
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

    const activeMessages = messages.filter((m) => !m.isCancelled);
    const totalRequests = activeMessages.filter((m: Message) => m.role === 'user').length;
    const totalTokenUsage = activeMessages.reduce(
      (sum: number, m: Message) => sum + (m.token_usage || 0),
      0,
    );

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

    const resolvedTitle =
      title || (existing as any)?.metadata?.title || 'New Conversation';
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

    // Notify backend (keep for compatibility)
    electronWidgetBridge.postMessage({
      command: 'deleteConversation',
      conversationId: conversationId,
    });

    return true;
  } catch (error) {
    console.error('[ConversationService][deleteConversation] Error:', error);
    return false;
  }
};
