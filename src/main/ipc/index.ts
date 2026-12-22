/**
 * ------------------------------------------------------------------
 * IPC Module Index
 * ------------------------------------------------------------------
 * Điểm xuất khẩu tập trung (Barrel File) cho toàn bộ hệ thống IPC Handler.
 * Cung cấp một interface sạch sẽ cho Main Process để khởi tạo tất cả
 * kênh giao tiếp với Renderer mà không cần biết cấu trúc nội tại của từng module.
 *
 * Exports:
 * - setupAppHandlers, setupBrowserHandlers, ... : Các hàm khởi tạo handler theo domain
 * - closeAllBrowserSessions                     : Hàm cleanup tài nguyên đặc biệt
 * ------------------------------------------------------------------
 */

export * from './app/app.handlers';
export * from './workspace/fs.handlers';
export { setupDialogHandlers } from './app/dialog.handlers';
export { setupConversationHandlers } from './data/conversation.handlers';
export { setupWindowHandlers } from './app/window.handlers';
export { setupTargetLockHandlers } from './app/target-lock.handlers';

export { setupGitHandlers } from './workspace/git.handlers';
export { setupBackupHandlers } from './data/backup.handlers';
export { setupSqlViewerHandlers } from './data/sql-viewer.handlers';

export { setupLoggerHandlers } from './app/logger.handlers';
// export { setupBrowserHandlers } from './puppeteer.handlers'; // Deprecated - moved to recon server
export { setupReconHandlers } from './recon/recon.handlers';
export { registerWorkspaceHandlers } from './workspace/webview.handlers';
export { setupSkillHandlers } from './data/skill.handlers';


export { setupRuntimeHandlers } from './app/runtime.handlers';
export { setupDevicesHandlers } from './app/devices.handlers';

