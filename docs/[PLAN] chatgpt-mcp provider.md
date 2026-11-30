# [PLAN] Provider `chatgpt-mcp` (ChatGPT gọi tool qua MCP + Cloudflare Tunnel)

> Trạng thái: CHƯA implement. Đây là bản phân tích + kế hoạch để làm ở phiên sau.
> Phạm vi: `AIWeb2API/src/provider/chatgpt-mcp`, `AIWeb2API` (MCP gateway, tunnel, client bridge), Zen (`ModelAccountPickerModal`, system prompt, tool bridge), Profile (source Chrome).

---

## 1. Workflow bạn đề xuất (tóm tắt)

1. Provider `chatgpt-mcp` (name `ChatGPT MCP`), 1 model `ChatGPT Default` (id `chatgpt-default`).
2. Chọn model -> chọn account (có tab bar source như `SourceBar`, mặc định Chrome) -> tạo tunnel (dùng `CLOUDFLARE_TUNNEL_TOKEN`) nếu project chưa có.
3. Mỗi project = 1 localserver + 1 tunnel. Nhiều account dùng chung tunnel của project.
4. Zen có UI mở cửa sổ browser load profile + CDP.
5. Gửi message: AIWeb2API dùng DOM: click `Trò chuyện mới` -> dán message vào ProseMirror -> click nút Gửi.
6. System prompt (do `modules/Code` quản lý) không gửi tool definition mà gửi danh sách endpoint API + cách dùng.
7. ChatGPT gọi API qua tunnel -> localserver của AIWeb2API nhận -> đẩy lên Zen -> handler `modules/Code/agent/tools` chạy -> trả kết quả cho ChatGPT.

## 2. Kết luận đánh giá

Hướng đi khả thi nhưng có **4 vấn đề lớn cần sửa/quyết định trước khi code**. Phần còn lại (DOM automation, UI, provider skeleton) là việc kỹ thuật bình thường.

### 2.1 [CRITICAL] ChatGPT không tự gọi HTTP endpoint tùy ý chỉ nhờ system prompt

- ChatGPT web không có tool `http_request` tự do. Nói endpoint trong prompt thì model chỉ có thể (không ổn định) dùng browsing để GET, không POST, và hay bị chặn.
- Cách chính thống để ChatGPT gọi công cụ ngoài: **Connector / MCP server (Developer mode)** hoặc Custom GPT Actions (OpenAPI). Tên provider `chatgpt-mcp` cho thấy đúng hướng MCP.
- Hệ quả: tool được **khai báo qua giao thức MCP (`tools/list`)**, không phải qua system prompt. System prompt chỉ cần ngắn: dùng connector nào, quy ước làm việc, đường dẫn tương đối theo project root.
- Việc cần làm: AIWeb2API phải expose **MCP server (Streamable HTTP)** thay vì REST tự chế. Mỗi tool Code (`read_file`, `write_to_file`, `replace_in_file`, `list_files`, `find_files`, `grep`, `run_command`, `git_*`...) map thành 1 MCP tool với JSON schema.
- **Spike bắt buộc trước (Phase 0)**: xác nhận tài khoản ChatGPT có Developer mode / custom connector, thêm 1 MCP server echo qua tunnel, xem ChatGPT gọi được không, có hỏi xác nhận (confirm) mỗi lần không.

### 2.2 [CRITICAL] Connector URL gắn theo account ChatGPT, không theo project

- Connector được đăng ký trong Settings của **từng tài khoản ChatGPT** với 1 URL cố định. Nếu URL phụ thuộc project thì đổi project = phải đăng ký lại connector ở mọi account. Không chấp nhận được.
- Giải pháp đề xuất: **URL ổn định theo account**, project được bind động phía server:
  - Endpoint: `https://<public-host>/mcp/<accountSecret>` (`accountSecret` ngẫu nhiên >= 128 bit, lưu DB).
  - Khi `handleMessage` chạy, AIWeb2API ghi binding `accountId -> { projectId, zenClientId, conversationId }`.
  - Tool call tới `/mcp/<accountSecret>` được route theo binding hiện tại.
  - Mỗi account chỉ chạy 1 chat tại 1 thời điểm (đã có request lock kiểu zai-browser) nên không đụng nhau.
- Vẫn giữ khái niệm "mỗi project có localserver riêng" ở mức logic (context, root path, session), nhưng **không cần port/tunnel riêng**.

### 2.3 [CRITICAL] `CLOUDFLARE_TUNNEL_TOKEN` = 1 named tunnel = 1 ingress cố định

- Token chỉ chứa account tag + tunnel id + secret. Hostname public và service đích (vd `http://localhost:PORT`) được cấu hình ở Cloudflare dashboard, không nằm trong token.
- Hệ quả: 1 token không thể trỏ mỗi project sang 1 port khác. Chạy nhiều `cloudflared --token` cùng token chỉ tạo thêm connector cho cùng 1 tunnel (cùng ingress), request bị cân bằng ngẫu nhiên.
- Phương án:
  - **A (khuyến nghị)**: 1 tunnel toàn cục, ingress trỏ 1 port gateway duy nhất (ví dụ port HTTP chính 8888 hoặc 1 port MCP riêng). Phân biệt account/project bằng path + secret. Cần thêm env `CLOUDFLARE_TUNNEL_PUBLIC_URL` (hostname đã cấu hình ở dashboard) vì token không chứa hostname.
  - B: Quick tunnel (`cloudflared tunnel --url`) mỗi project: không cần token nhưng URL `trycloudflare.com` đổi mỗi lần chạy -> phải đăng ký lại connector. Loại.
  - C: Tạo tunnel + DNS route theo project qua Cloudflare API: cần API token + account id + zone, không dùng được chỉ với tunnel token. Chỉ cân nhắc nếu sau này thật sự cần cô lập.
- Dùng A. Tunnel chạy lazy (khi có account/project đầu tiên chọn provider này), dừng khi thoát app / không còn session.

### 2.4 [HIGH] Bảo mật: tunnel public = RCE vào máy

`run_command`, `write_to_file`, `delete_file` qua Internet là rủi ro rất cao:

- Secret path dài, ngẫu nhiên, hỗ trợ rotate; rate limit; chỉ HTTPS; không log secret/token (`SECRET-REDACT`).
- Mọi tool đều đi qua Zen (nơi có approval policy). Tool phá hủy/`run_command` bắt buộc Zen xác nhận theo mode hiện tại.
- Scope path theo project root, chặn path traversal; whitelist tool theo mode (vd chế độ read-only chỉ expose `read_file`, `list_files`, `find_files`, `grep`, `git_status`, `git_diff`).
- Chỉ nhận tool call khi có request đang chạy (binding còn hiệu lực); hết hạn binding thì từ chối.
- Prompt injection: nội dung web ChatGPT đọc có thể ra lệnh gọi tool. Cần confirm cho tool ghi/chạy lệnh.
- Audit log mọi tool call (không kèm nội dung file nhạy cảm).

## 3. Kiến trúc đề xuất

```
Zen (renderer)
  |  POST /v1/accounts/:id/messages (SSE)   <-- đã có (chat.controller)
  |  <-- SSE meta: {tool_call:{id,tool,params}}
  |  --> POST /v1/mcp/tool-results {id,result}
AIWeb2API
  |- provider chatgpt-mcp  : điều khiển ChatGPT web qua CDP + DOM
  |- mcp-gateway           : /mcp/:accountSecret  (MCP Streamable HTTP)
  |- tunnel-manager        : spawn cloudflared --token, health, restart
  |- tool-bridge           : pending call map {callId -> promise}, timeout
Cloudflare Tunnel -> ChatGPT (connector) -> /mcp/:accountSecret
```

### 3.1 Luồng 1 lượt chat

1. Zen gửi message (SSE). `chatgpt-mcp.handleMessage` bind `accountId -> {project, SSE response, conversationId}`.
2. Đảm bảo browser account đang chạy (CDP) và tunnel sống.
3. Nếu `conversationId` rỗng: mở chat mới. Nếu có: điều hướng `https://chatgpt.com/c/<id>` (KHÔNG bấm New chat cho message tiếp theo).
4. Chèn text vào composer, gửi.
5. Theo dõi DOM để stream text về `onContent`; phát hiện kết thúc -> `onDone`.
6. Trong lúc ChatGPT chạy, nếu nó gọi MCP tool: gateway tạo `callId`, đẩy `tool_call` lên Zen qua SSE meta, chờ Zen POST kết quả, trả lại cho ChatGPT.
7. Lấy URL `/c/<id>` sau khi có chat -> `onSessionCreated(id)`.

### 3.2 Kênh AIWeb2API -> Zen cho tool call

- MVP: dùng chính SSE của request chat (thêm event meta `tool_call`) + endpoint POST trả kết quả. Không cần WS mới.
- Không dùng `ExtensionWebSocketServer` hiện tại (port 8899): nó dành cho extension zai-bridge (client `content`/`background`, parse chunk riêng của Z.AI). Nếu sau này cần kênh 2 chiều độc lập, thêm namespace riêng `?client=zen` thay vì sửa logic extension.
- Lưu ý `chat.controller.ts` hiện có timeout stream 5 phút và chỉ reset khi có chunk đầu: phải gia hạn/reset khi có tool_call để không cắt ngang chuỗi tool dài.

### 3.3 Điều khiển ChatGPT bằng DOM/CDP

- Tái dùng `infra/browser/cdp.service.ts` (`launchBrowser(url, userDataDir, ext, profileDirectory)`, `evaluate`, `send`). Cần mở rộng: giữ session lâu dài theo account (hiện `login.service.captureBrowserProfileViaCDP` đóng khi browser exit), thêm `Input.insertText`, `Input.dispatchKeyEvent`, `Runtime.addBinding`/`Runtime.bindingCalled`.
- Selector: class Tailwind trong HTML bạn dán không ổn định. Ưu tiên theo thứ tự: `data-testid` (nếu có, vd send-button, create-new-chat-button) -> `role`/`aria-label` (đa ngôn ngữ: `Gửi`/`Send`, `Trò chuyện mới`/`New chat`) -> `href`. Gom selector + danh sách label i18n vào `chatgpt-mcp.constant.ts` để dễ sửa khi ChatGPT đổi UI.
- Dán message: focus `div.ProseMirror[contenteditable]` rồi dùng CDP `Input.insertText` (ổn với ProseMirror, giữ xuống dòng). Không set `innerHTML`. Prompt dài: chia nhỏ hoặc paste qua clipboard event.
- Nút Gửi chỉ xuất hiện khi composer có text: chờ nút enabled rồi click (hoặc Enter nếu nút không có).
- Đọc response: `MutationObserver` trên `[data-message-author-role=assistant]` gửi delta về qua binding. Kết thúc: nút Stop biến mất + nút Gửi trở lại + im lặng N giây. Lấy markdown thay vì innerText nếu có thể.
- Xử lý trạng thái bất thường: chưa đăng nhập, captcha/Cloudflare challenge, hết quota, model picker, dialog confirm tool của ChatGPT (xem rủi ro).
- Chrome 136+: `--remote-debugging-port` bị bỏ qua với user-data-dir mặc định. `profile-context.ts` đã xử lý bằng cách copy profile sang thư mục tạm; dùng lại, nhưng cần chính sách đồng bộ ngược cookie/session nếu muốn giữ đăng nhập.

## 4. Thay đổi theo từng phần

### 4.1 AIWeb2API

| File | Việc |
|---|---|
| `src/provider/chatgpt-mcp/index.ts` | export default provider |
| `chatgpt-mcp.constant.ts` | PROVIDER_ID=`chatgpt-mcp`, PROVIDER_NAME=`ChatGPT MCP`, MODELS=[`chatgpt-default` / `ChatGPT Default`], CONNECTION_TYPE=`browser`, selectors, i18n labels, timeout |
| `chatgpt-mcp.types.ts` | credential, binding, pending call, DOM event types |
| `chatgpt-mcp.provider.ts` | `name`, `static config` (spread `DEFAULT_PROVIDER_CONFIG`), `getModels`, `handleMessage`, `login` (CDP login chatgpt.com), `getUserProfile` |
| `chatgpt-mcp.browser.ts` | điều khiển DOM (new chat, paste, send, observe, detect done) |
| `src/provider/manifest.ts` | import + thêm vào `ALL_PROVIDERS` (thứ tự alphabet) |
| `src/services/tunnel.service.ts` (mới) | spawn `cloudflared tunnel run --token`, health, restart, stop; đọc `CLOUDFLARE_TUNNEL_TOKEN` + `CLOUDFLARE_TUNNEL_PUBLIC_URL` từ env |
| `src/services/mcp-gateway.service.ts` (mới) | MCP server (tools/list, tools/call), map secret -> binding, tool-bridge |
| `src/http/routes/mcp.routes.ts` + controller (mới) | `/mcp/:accountSecret`, `/v1/mcp/tool-results`, `/v1/mcp/status` |
| `src/http/routes/index.ts`, `bootstrap/app.ts` | mount route (MCP nên mount ngoài `/v1`, không CORS rộng) |
| `src/http/controllers/chat.controller.ts` | thêm event `tool_call`, reset timeout khi có tool |
| `.env` / `config` | thêm `CLOUDFLARE_TUNNEL_PUBLIC_URL`; không commit token |
| `scripts/build-bin.js` / `tsup` | `cloudflared` không bundle vào pkg; tải về appData lần đầu (có checksum) hoặc yêu cầu cài sẵn |

Lưu ý: `registry.register` đã tự tạo alias bỏ dấu cách/chấm; provider `name` nên là `chatgpt-mcp` (lowercase key) để khớp `providerId`.

### 4.2 Zen (renderer)

- `ModelAccountPickerModal.tsx` (1577 dòng): thêm nhóm provider `ChatGPT MCP` với 1 model card `ChatGPT Default`. Click card -> danh sách account có **tab bar source** (mặc định chỉ Chrome).
- Tab bar: `Profile/.../SourceBar.tsx` gắn chặt với type của module Profile (`ProfileSource`, `SourceStats`, context menu...). Không import trực tiếp. Tách 1 component presentational nhỏ (`SourceTabs`) dùng `@shared`, hoặc làm bản rút gọn trong Zen. Giữ danh sách source lấy từ Profile (`BROWSERS`, mặc định `chrome`).
- Account card: chọn account -> gọi `ensureProjectBridge(projectId, accountId)` (tạo/bind tunnel session, hiển thị trạng thái: tunnel, browser, connector).
- UI mở cửa sổ browser profile + CDP: nút trong header/composer của Zen (IPC gọi AIWeb2API launch). Hiển thị trạng thái: browser đang chạy, đã login ChatGPT, connector đã thêm chưa.
- Onboarding connector (lần đầu mỗi account): hiển thị URL `https://<public>/mcp/<accountSecret>` + hướng dẫn thêm connector. MVP thủ công; sau này có thể tự động qua DOM Settings.
- Nhận `tool_call` từ SSE meta -> chạy qua pipeline executor hiện có trong `modules/Code/agent/tools/*/*.executor.ts` -> POST kết quả. Cần đọc kỹ cách executor được gọi hiện nay (chưa đọc, xem Phase 3) và hiển thị bằng renderer tương ứng.
- `features/chat/registries/tool_format.registry.ts`: thêm format `mcp` (không parse tool call từ text). Nếu không, parser sẽ cố tìm tool trong text trả về và hiển thị raw.
- Nhớ `module.registry.ts`: nếu thêm module/parser mới phải đăng ký ở cuối file (xem AGENTS.md).

### 4.3 System prompt (`modules/Code/agent/prompts`)

- `code.module.ts` đăng ký `systemPrompts` theo role (`code`, `orchestrator`, `planner`, `executor`...), mỗi role có `buildPrompt` + `buildToolFormatReminder(format)`.
- Thêm nhánh `ToolFormat = 'mcp'` trong từng prompt builder: thay phần định nghĩa tool bằng đoạn ngắn: dùng connector `<tên>` để thao tác file/lệnh, path tương đối project root, không in tool call dạng text, kết thúc bằng câu trả lời cuối.
- Giữ nguyên phần constraints/workflow; chỉ đổi phần tools. Cần kiểm tra `MAX_READ_LINES_PER_TURN`, `WRITE-BATCH-LIMIT`: ChatGPT gọi song song hay tuần tự do chính nó quyết, nên ràng buộc phải enforce ở gateway (giới hạn kích thước kết quả, số call/lượt).
- Multi-agent: orchestrator có thêm tool `create_agent`, `send_message`, `assign_task`...; quyết định có expose qua MCP hay không (đề xuất: MVP chỉ expose tool file/git/command).

## 5. Các vấn đề phát sinh khác

1. **ChatGPT hỏi xác nhận mỗi lần gọi tool** (đặc biệt tool ghi). Có thể cần bấm Confirm trong DOM; nếu không, lượt chat bị treo. Thêm watcher dialog confirm + tùy chọn auto-confirm (có cảnh báo bảo mật). Spike Phase 0 phải làm rõ.
2. **Connector phải được bật trong từng chat** (chọn trong composer) ở một số plan/UI. Phải tự động hóa hoặc kiểm tra trước khi gửi.
3. **Giới hạn thời gian/kích thước** tool call phía ChatGPT: kết quả lớn bị cắt, call quá lâu bị hủy. Cần truncate kết quả (kèm gợi ý đọc theo `start_line`/`end_line`), timeout + trả lỗi rõ ràng. `run_command` dài: trả về sau N giây kèm trạng thái đang chạy.
4. **Zen offline / tab Zen đóng** giữa chừng: tool call mồ côi. Cần timeout + trả lỗi cho ChatGPT, hủy lượt.
5. **Nhiều account / 1 project**: mỗi account 1 browser + 1 secret; account pool theo `accountSort`/cooldown hiện có. Một project chạy song song nhiều agent (multi-agent) -> nhiều account đồng thời, binding theo account nên không đụng nhau; cùng 1 account không chạy song song (lock).
6. **Điều khiển UI bằng DOM vi phạm ToS / dễ vỡ**: ChatGPT đổi UI là hỏng. Cô lập toàn bộ selector, có health check + log chẩn đoán, fallback báo lỗi rõ ràng.
7. **Lỗi Cloudflare/captcha trong browser profile**: cần UI để người dùng can thiệp thủ công (cửa sổ browser đã có).
8. **Message history**: Zen gửi cả mảng `messages`; provider chỉ gửi message cuối (như zai-browser) và bóc `<zen-user-content>` khi chat tiếp. Đồng bộ với cách Zen hiện đóng gói.
9. **Tính xác thực kết quả**: nội dung assistant trả lại gồm cả text trung gian ChatGPT viết giữa các lần gọi tool; cần quyết định stream toàn bộ hay chỉ câu trả lời cuối.
10. **pkg binary**: `fs.readdirSync` không dùng được trong bundle (đã có manifest tĩnh); `cloudflared` là binary ngoài -> tải/cài đặt riêng, đường dẫn lưu trong appData.

## 6. Các phase thực hiện

- **Phase 0 - Spike (bắt buộc, ~nửa ngày)**: MCP echo server + cloudflared bằng token + connector trong ChatGPT (Developer mode). Xác nhận: gọi được, cơ chế confirm, giới hạn timeout/size, connector có cần bật mỗi chat không. Kết quả quyết định có tiếp tục hướng này hay chuyển sang Custom GPT Actions/hướng khác.
- **Phase 1 - Provider skeleton**: constant/types/provider/index, đăng ký manifest, `getModels`, `login` qua CDP. Hiện model + account trong Zen.
- **Phase 2 - Browser driver**: mở profile + CDP bền vững, DOM: new chat/paste/send/observe/done, `onSessionCreated`, chat tiếp theo bằng `/c/<id>`.
- **Phase 3 - Tunnel + MCP gateway + tool bridge**: tunnel.service, `/mcp/:secret`, binding, SSE `tool_call`, POST kết quả, timeout/truncate; Zen thực thi qua executor hiện có.
- **Phase 4 - Zen UI**: model card, account list + source tabs, trạng thái tunnel/browser/connector, nút mở browser, onboarding connector.
- **Phase 5 - System prompt `mcp`**: nhánh tool format `mcp` ở các role, registry, reminder.
- **Phase 6 - Hardening**: bảo mật (rotate secret, rate limit, approval, audit), xử lý lỗi/health check, test thủ công end-to-end, cập nhật `AGENTS.md`.

## 7. Câu hỏi cần bạn chốt

1. Đồng ý đổi sang **1 tunnel toàn cục + URL MCP theo account (bind project động)** thay vì tunnel/port theo project?
2. Tài khoản ChatGPT của bạn có **Developer mode / custom connector** không? (quyết định Phase 0)
3. Hostname public của tunnel đã cấu hình ở Cloudflare dashboard chưa? Service đích trỏ port nào?
4. Chấp nhận tool ghi/chạy lệnh luôn cần Zen xác nhận (hoặc theo mode), kể cả khi ChatGPT đã confirm?
5. MVP có expose tool multi-agent (`create_agent`, `send_message`, `assign_task`...) hay chỉ file/git/command?
6. Source ngoài Chrome (Chromium/Edge/Brave) có cần ở MVP không, hay chỉ Chrome?

## 8. Rủi ro tổng hợp

| Rủi ro | Mức | Giảm thiểu |
|---|---|---|
| ChatGPT không hỗ trợ connector cho tài khoản / bị giới hạn | Cao | Phase 0 spike |
| UI ChatGPT đổi -> DOM hỏng | Cao | Selector tập trung, i18n labels, health check |
| RCE qua tunnel public | Cao | Secret path, approval Zen, scope, rate limit, audit |
| Confirm dialog treo lượt chat | Trung bình | Watcher + tùy chọn auto-confirm |
| Timeout/size tool result | Trung bình | Truncate, timeout, trả lỗi rõ |
| `cloudflared` thiếu/không chạy | Trung bình | Tải tự động + health check + thông báo UI |
| Chrome 136+ chặn CDP với profile mặc định | Trung bình | Dùng copy profile (đã có), kiểm tra cookie |

## 9. Tham chiếu code đã đọc

- `AIWeb2API/src/provider/manifest.ts`, `registry.ts`, `_shared/default-provider-config.ts`
- `AIWeb2API/src/provider/zai-browser/*` (mẫu provider browser)
- `AIWeb2API/src/domain/provider.types.ts` (`Provider`, `SendMessageOptions`)
- `AIWeb2API/src/http/controllers/chat.controller.ts` (SSE, timeout 5 phút)
- `AIWeb2API/src/infra/browser/cdp.service.ts`, `browser-instance-manager.ts`, `profile-context.ts`
- `AIWeb2API/src/infra/ws/websocket-server.ts` (dành cho extension, không dùng cho Zen bridge)
- `AIWeb2API/src/bootstrap/{app,server,env}.ts`, `src/index.ts` (HTTP 8888, WS 8899)
- `src/renderer/src/modules/Code/agent/tools/*` (executor/handler/parser/renderer theo tool), `tool.types.ts`
- `src/renderer/src/modules/Code/code.module.ts` (đăng ký `systemPrompts`)
- `src/renderer/src/modules/Profile/features/sources/components/SourceBar.tsx`
- `src/renderer/src/components/Widgets/Zen/features/composer/components/ModelAccountPickerModal.tsx`

### Chưa đọc, cần đọc ở phase implement

- Cách Zen gọi executor và vòng lặp tool hiện tại (`useChat`/processing, `tool_format.registry.ts`).
- Phần render account list trong `ModelAccountPickerModal.tsx` và cache `provider-model-cache.store`.
- `account.repository` / `login.controller` (lưu account browser, `user_data_dir`).
- `config.service` (`chromium_profile_dir`, `chromium_profile_subpath`).
- Nơi Zen main process gọi AIWeb2API (base URL/port) để thêm IPC mở browser.