/**
 * ------------------------------------------------------------------
 * Conversation Service
 * ------------------------------------------------------------------
 * Service xử lý lưu/đọc/xóa conversation trong chat.
 * Chuyển đổi Message[] sang format của hệ thống mới và sync với backend.
 *
 * Main functions:
 * - saveConversation()    : Lưu conversation hiện tại
 * - deleteConversation()  : Xóa conversation theo ID
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Services ──
import {
  ConversationService as NewConversationService,
  ConversationData as NewConversationData,
  generateMessageId,
} from '../../../shared/conversations/conversation-storage.service';
import { electronWidgetBridge } from '../../../shared/platform/electron-widget-bridge.service';

// ── Types ──
import { Message } from '../types/message.types';
import type { WorkflowAgentId } from '../types/workflow_agent.types';
import type { ToolFormatId } from '../types/tool_format.types';

// ── Local ──
import { ConversationCache } from '../stores/conversation_cache.store';
import { ProviderConnectionStore } from '../stores/provider_connection.store';
import { getModuleIdFromContext } from './conversation_context.service';

// ── Utils ──

// ─── Functions ──────────────────────────────────────────────────────────
/**
 * Convert Message[] from Chat to New System format
 */
function convertMessagesToNewFormat(messages: Message[]): NewConversationData['messages'] {
  return messages
    .filter((m) => !m.isCancelled)
    .map((m) => ({
      ...m,
      id: m.id || generateMessageId(),
      role: m.role,
      content: m.content,
      timestamp: m.timestamp || Date.now(),
      tokenUsage: m.token_usage ?? m.usage?.total_tokens,
      token_usage: m.token_usage ?? m.usage?.total_tokens,
      conversationId: m.conversationId,
      providerId: m.providerId,
      modelId: m.modelId,
      accountId: m.accountId,
      isError: m.isError,
    }));
}

export const saveConversation = async (
  sessionId: number,
  folderPath: string | null,
  messages: Message[],
  conversationId?: string,
  skipTimestampUpdate?: boolean,
  providerConversationId?: string,
  toolOutputs?: Record<string, { output: string; isError: boolean; terminalId?: string }>,
  singleLineReviewActions?: Record<string, { action: any; actionId: string; messageId: string }>,
  conversationFileStats?: {
    totalFiles: number;
    totalAdditions: number;
    totalDeletions: number;
  },
  conversationOverrides?: {
    useSkillEnabled?: boolean;
    memoryEnabled?: boolean;
    toolFormat?: ToolFormatId;
    workflowAgentId?: WorkflowAgentId | null;
  },
): Promise<string> => {
  try {
    const convId = conversationId || Date.now().toString();
    const moduleId = getModuleIdFromContext(sessionId, folderPath);

    // Get existing conversation data
    let existingData: NewConversationData | null = null;
    try {
      existingData = await NewConversationService.get(moduleId, convId, folderPath);
    } catch (error) {
      // Conversation doesn't exist yet, will create new
    }

    // Check cache for additional data
    const cached = ConversationCache.get(convId);
    if (cached && !existingData) {
      existingData = {
        conversationId: convId,
        providerConversationId: cached.providerConversationId,
        messages: cached.messages || [],
        toolOutputs: cached.toolOutputs,
        singleLineReviewActions: cached.singleLineReviewActions,
        conversationFileStats: cached.conversationFileStats,
        createdAt: Date.now(),
        lastModified: Date.now(),
      };
    }

    // Merge tool outputs
    const mergedToolOutputs =
      toolOutputs && Object.keys(toolOutputs).length > 0
        ? { ...(existingData?.toolOutputs || {}), ...toolOutputs }
        : existingData?.toolOutputs || undefined;

    // Merge single line review actions
    const mergedSingleLineReviewActions =
      singleLineReviewActions && Object.keys(singleLineReviewActions).length > 0
        ? {
            ...(existingData?.singleLineReviewActions || {}),
            ...singleLineReviewActions,
          }
        : existingData?.singleLineReviewActions || undefined;

    // Convert messages to new format
    const convertedMessages = convertMessagesToNewFormat(messages);

    // Prepare data for new system
    const newData: NewConversationData = {
      conversationId: convId,
      providerConversationId: providerConversationId || existingData?.providerConversationId,
      connectionType:
        ProviderConnectionStore.get(
          [...messages].reverse().find((m) => m.providerId)?.providerId,
        ) ?? existingData?.connectionType,
      messages: convertedMessages,
      toolOutputs: mergedToolOutputs,
      questionAnswers: existingData?.questionAnswers,
      singleLineReviewActions: mergedSingleLineReviewActions,
      conversationFileStats: conversationFileStats || existingData?.conversationFileStats,
      conversationOverrides: conversationOverrides || existingData?.conversationOverrides,
      createdAt: existingData?.createdAt || Date.now(),
      lastModified: skipTimestampUpdate ? existingData?.lastModified || Date.now() : Date.now(),
    };

    // Save to new system
    await NewConversationService.save(moduleId, convId, newData, folderPath);

    // Update cache
    ConversationCache.set(convId, {
      messages: convertedMessages as Message[],
      conversationId: convId,
      providerConversationId: newData.providerConversationId,
      toolOutputs: mergedToolOutputs,
      singleLineReviewActions: mergedSingleLineReviewActions,
      conversationFileStats: conversationFileStats,
    });

    // Lưu vào hệ thống mới đã đủ — không cần sync thêm qua postMessage
    // (gây duplicate folder "unknown" do thiếu moduleId trong payload)

    return convId;
  } catch (error: any) {
    console.error('[ConversationService][saveConversation] ❌ Error:', error);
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

    // Delete from new system
    await NewConversationService.delete(moduleId, conversationId, folderPath);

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
