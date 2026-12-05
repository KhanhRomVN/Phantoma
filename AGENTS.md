# AGENTS.md

## Dev environment tips
- `AIWeb2API/` là backend riêng (Express) nằm trong repo; log của nó có đường dẫn dạng `src/services/...` tương đối với thư mục `AIWeb2API/`, không phải `src/` của renderer.
- MCP session guard: `AIWeb2API/src/services/mcp-session-guard.service.ts`; endpoint heartbeat: `POST /v1/mcp/:providerId/sessions/:accountId/heartbeat` (`AIWeb2API/src/http/controllers/mcp.controller.ts`).

## Testing instructions
- Kiểm tra type cho AIWeb2API: `npx tsc --noEmit` chạy trong thư mục `AIWeb2API`.