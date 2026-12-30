/**
 * ------------------------------------------------------------------
 * Conversation Title Executor (Electron adapter)
 * ------------------------------------------------------------------
 * Cập nhật title cho conversation hiện tại qua Electron IPC (title:update).
 *
 * Đồng bộ từ Zen VSCode: bên đó title được trích từ content block
 * (conversation_title.parser) và bắn onConversationTitleChange cho host.
 * Electron giữ executor IPC này để:
 * - module.registry.getExecutor('conversation_title') vẫn tìm được tool lõi
 * - luồng MCP/executeSingleAction gọi trực tiếp được.
 *
 * Main functions:
 * - executeConversationTitle() : Gọi IPC title:update với moduleId/conversationId
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import type { ExecutorContext } from '../../types/tool/executor.types';

// ─── Services ──
import { ipcService } from '@renderer/services/ipc.service';

// ─── Functions ──────────────────────────────────────────────────────────
export async function executeConversationTitle(
  params: { title: string },
  ctx: ExecutorContext,
): Promise<string | null> {
  const title = (params.title || '').trim();
  if (!title) {
    return '[conversation_title] Result: Error - title is required';
  }

  const moduleId = ctx.moduleId || '';
  const conversationId = ctx.conversationIdRef?.current || '';
  const folderPath = ctx.folderPath ?? null;

  if (!moduleId || !conversationId) {
    return '[conversation_title] Result: Error - moduleId/conversationId missing in context';
  }

  const ipc = ipcService;
  if (!ipc) {
    return '[conversation_title] Result: Error - Electron IPC not available';
  }

  try {
    const result = await ipc.invoke('title:update', {
      moduleId,
      conversationId,
      title,
      folderPath,
    });
    if (!result?.success) {
      return `[conversation_title] Result: Error - ${result?.error || 'Failed to update title'}`;
    }
  } catch (err: any) {
    return `[conversation_title] Result: Error - ${err?.message || String(err)}`;
  }

  return `[conversation_title] Result: Title updated to "${title}"`;
}
