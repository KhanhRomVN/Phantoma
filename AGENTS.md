# AGENTS.md

## Dev environment tips
- AIWeb2API: `cd AIWeb2API && npx tsc --noEmit -p .` (đang có 2 lỗi cũ ở src/services/chat.service.ts dòng 94, 149).
- Renderer: `npx tsc --noEmit -p tsconfig.renderer.json` (đang có 1 lỗi cũ ở modules/Emulate/components/WorkspacePanel/index.tsx). `grep` trên src/renderer/src bị cắt ở 500 file, nên grep theo folder hẹp.
- Tool ttìm `.env` / `.env.example` bị chặn đọc/ghi; người dùng phải tự sửa.
- Backend `code/`: `safePath(..., { withinProject: true })` (code/src/infrastructure/filesystem/project-path-access.adapter.ts) chỉ cho path nằm trong worktree đã đăng ký -> lỗi "X is outside registered projects". Với folder chưa đăng ký (vd modal CreateBranch) dùng `codeApi.git.repoIdentity` / `isRepo` / `repoInfo` (không withinProject) thay vì `git.status`.

## Kiến trúc MCP (ChatGPT MCP provider)
- Tunnel dùng ngrok (AIWeb2API/src/services/tunnel.service.ts, env NGROK_DOMAIN / NGROK_AUTHTOKEN do welcome TUI hỏi và lưu ở preferences.json (cli/preferences.ts), nạp vào process.env; NGROK_PATH vẫn đọc từ env).
- Endpoint duy nhất `POST /mcp` (AIWeb2API/src/bootstrap/app.ts) -> mcp-gateway.service.ts. Gateway KHÔNG tự định nghĩa tool.
- Tool do từng ZenModule khai báo qua `mcpTools` (zen_module.types.ts, ví dụ code.module.ts); executor chạy ở renderer. Code module: tool nào có field `mcp` trong `CODE_TAG_REGISTRY` (src/renderer/src/modules/Code/agent/tag-registry.ts) thì tự lên MCP (`CODE_MCP_TOOLS` trong code.module.ts được dẫn xuất từ đó); mọi tool đều có `mcp` trong registry (đã xóa hẳn git_status/git_diff/commit_message khỏi modules/Code); tool nào được mở tùy mode qua `getMcpToolNames` (agent/mcp-tool-sets.ts: single-agent = TOOL_DOCS của prompts/code, multi-agent = *_TOOLS của từng role). Bridge đăng ký lại mỗi 5s nên đổi mode tự cập nhật.
- Renderer nối gateway qua SSE: features/chat/registries/mcp_bridge.ts (`startMcpBridge`), đăng ký tool theo scope `getConversationScope()` (vd `code:<projectId>`); ChatGPT truyền scope qua tham số `project_id`. Scope = `code:<worktrees.id>` (branch id, KHÔNG phải projects.id); mcp_bridge.ts `buildContext` resolve folder bằng `services.getWorktreeById` (code.module.ts), fallback `getProjectById`.