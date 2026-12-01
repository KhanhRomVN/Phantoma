/**
 * ------------------------------------------------------------------
 * Chat Types
 * ------------------------------------------------------------------
 * Định nghĩa type cho chat session.
 *
 * Main types:
 * - ChatSession : Thông tin phiên chat hiện tại
 * ------------------------------------------------------------------
 */

// ─── Types ──────────────────────────────────────────────────────────────
export interface ChatSession {
  sessionId: number;          // unique identifier for the chat session
  folderPath: string | null;  // workspace folder path
  conversationId?: string | null; // conversation ID for loading history
  canAccept: boolean;         // whether the chat can accept new messages
  viewOnly?: boolean;         // mở từ history với connectionType = mcp: chỉ xem
}
