/**
 * ------------------------------------------------------------------
 * IPC Conversation Handlers
 * ------------------------------------------------------------------
 * Cầu nối IPC cho việc quản lý lịch sử hội thoại AI. Ủy quyền toàn bộ
 * thao tác CRUD xuống ConversationStorage. Thư mục lưu được chọn theo
 * moduleId, xem header của ConversationStorage.ts.
 *
 * Constants:
 * - storage : Instance đơn lẻ của ConversationStorage dùng chung cho mọi request
 *
 * Channels (payload đều nhận thêm folderPath tùy chọn):
 * - revertConversation    : Cắt lịch sử hội thoại về trước một tin nhắn
 * - openConversationFolder: Mở thư mục hội thoại trong trình quản lý file
 * - conversation:save     : Lưu hoặc cập nhật một cuộc hội thoại cụ thể
 * - conversation:get      : Truy xuất nội dung đầy đủ của một hội thoại theo ID
 * - conversation:list     : Liệt kê tất cả ID hội thoại thuộc một project
 * - conversation:delete   : Xóa vĩnh viễn một hội thoại duy nhất
 * - conversation:deleteAll: Dọn sạch toàn bộ lịch sử hội thoại của một project
 * - title:update          : Cập nhật title hội thoại (tool conversation_title)
 *
 * Functions:
 * - setupConversationHandlers() : Entry point đăng ký IPC handler nhóm 'conversation:'
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Electron ──
import { ipcMain, shell } from 'electron';

// ── Internal ──
import { ConversationStorage } from '../../storage/ConversationStorage';
import {
  createCheckpoint,
  deleteCheckpoints,
  revertCheckpoints,
} from '../../storage/CheckpointStorage';
import { logger } from '@main/utils/logger';

// ─── Constants ──────────────────────────────────────────────────────────
const storage = new ConversationStorage();

// ─── Functions ──────────────────────────────────────────────────────────
export function setupConversationHandlers(): void {
  // Save conversation
  ipcMain.handle('conversation:save', async (_, { moduleId, conversationId, data, folderPath }) => {
    try {
      await storage.saveConversation(moduleId, conversationId, data, folderPath);
      return { success: true };
    } catch (error: any) {
      logger.error('[IPC][conversation:save] ❌ Failed to save conversation:', {
        error: error.message,
        moduleId,
        conversationId,
      });
      throw error;
    }
  });

  // Get conversation
  ipcMain.handle('conversation:get', async (_, { moduleId, conversationId, folderPath }) => {
    try {
      const data = await storage.getConversation(moduleId, conversationId, folderPath);
      return data;
    } catch (error) {
      logger.error('[IPC] Failed to get conversation:', error);
      return null;
    }
  });

  // List conversations
  ipcMain.handle('conversation:list', async (_, { moduleId, folderPath }) => {
    try {
      const ids = await storage.listConversations(moduleId, folderPath);
      return ids;
    } catch (error) {
      logger.error('[IPC] Failed to list conversations:', error);
      return [];
    }
  });

  // Delete conversation
  ipcMain.handle('conversation:delete', async (_, { moduleId, conversationId, folderPath }) => {
    try {
      await storage.deleteConversation(moduleId, conversationId, folderPath);
      await deleteCheckpoints(conversationId);
      return { success: true };
    } catch (error) {
      logger.error('[IPC] Failed to delete conversation:', error);
      throw error;
    }
  });

  ipcMain.handle('checkpoint:create', (_, { conversationId, filePath, mustExist }) =>
    createCheckpoint(conversationId, filePath, mustExist),
  );

  // Revert conversation to before a message (truncate history, notify renderer)
  ipcMain.handle(
    'revertConversation',
    async (event, { moduleId, conversationId, messageId, folderPath }) => {
      try {
        const data = await storage.getConversation(moduleId, conversationId, folderPath);
        if (!data) throw new Error(`Conversation ${conversationId} not found`);

        const index = data.messages.findIndex((m) => m.id === messageId);
        if (index === -1) throw new Error(`Message with ID ${messageId} not found in history`);

        const since = data.messages[index].timestamp;
        if (since) await revertCheckpoints(conversationId, since);

        data.messages = data.messages.slice(0, index);
        await storage.saveConversation(moduleId, conversationId, data, folderPath);

        event.sender.send('conversationReverted', { conversationId });
        return { success: true };
      } catch (error: any) {
        logger.error('[IPC][revertConversation] Failed to revert conversation:', error);
        event.sender.send('conversationRevertedError', { conversationId, error: error.message });
        return { success: false, error: error.message };
      }
    },
  );

  // Open conversation folder in the OS file manager
  ipcMain.handle(
    'openConversationFolder',
    async (_, { moduleId, conversationId, folderPath }) => {
      const target = storage.resolveConversationLocation(
        moduleId,
        conversationId,
        folderPath ?? null,
      );
      if (!target) return { success: false, error: 'Conversation folder not found' };
      if (target.isFile) {
        shell.showItemInFolder(target.path);
        return { success: true };
      }
      const error = await shell.openPath(target.path);
      return error ? { success: false, error } : { success: true };
    },
  );

  // Update conversation title (tool conversation_title)
  ipcMain.handle('title:update', async (_, { moduleId, conversationId, title, folderPath }) => {
    try {
      if (!title || !title.trim()) {
        return { success: false, error: 'title is required' };
      }
      const ok = await storage.updateConversationTitle(
        moduleId,
        conversationId,
        title.trim(),
        folderPath ?? null,
      );
      return { success: ok };
    } catch (error: any) {
      logger.error('[IPC][title:update] Failed:', error.message);
      return { success: false, error: error.message };
    }
  });

  // Delete all conversations
  ipcMain.handle('conversation:deleteAll', async (_, { moduleId, folderPath }) => {
    try {
      await storage.deleteAllConversations(moduleId, folderPath);
      return { success: true };
    } catch (error) {
      logger.error('[IPC] Failed to delete all conversations:', error);
      throw error;
    }
  });
}