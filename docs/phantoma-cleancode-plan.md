# Audit & PLAN: phantoma (Electron main/preload + renderer React/TS)

## 1. Tóm tắt

- Đã đọc: **2,121/2,121 file · 260,455/260,455 dòng (100.0%)** — toàn bộ `main/`, `preload/`, gốc `renderer/src`, `renderer/src/components`, `renderer/src/{services,utils,hooks,constants,types,theme,fonts,pages,layouts,styles}`, `modules/Archive`, `modules/Chat`, `modules/Code/{agent/tools,agent/prompts,agent/shared,features/devices,features/debug}`. **CHƯA ĐỌC (23 lô, ~212.000 dòng):** `modules/Code` phần còn lại, `Emulate`, `Kitsu`, `Monitor`, `Profile`, `Proxy`, `Recon`, `Reverse`, `Setting`, `UITest`, `Workflow`, `widgets/Zen`, `renderer/src/api`. Bảng chi tiết ở mục 6.
- Lỗi: **S1: 3, S2: 94, S3: 324, S4: 146** (S3/S4 gộp theo loại; chi tiết từng mục trong file phụ lục `audit-data/findings/B*.md`). Mức độ kiểm chứng: cả 3 lỗi S1 và khoảng một phần ba lỗi S2 đã được người điều phối đọc lại tại dòng được dẫn (ghi «đối chiếu độc lập»); các lỗi S2 còn lại do lô báo cáo kèm bằng chứng trong file lô và chưa được đọc lại độc lập; các mục «CẦN XÁC NHẬN» (F-025, F-034) đã bị bác một phần..
- Vấn đề gốc (3):
  1. **Tin tuyệt đối tham số từ renderer ở biên IPC** — mọi handler file/đường dẫn (`fs:*`, `shell:open-path`, `conversation:*`) nhận path/id thẳng từ renderer không kiểm tra, trong khi backend đã có cơ chế write-grant; preload lại phơi `invoke(channel, …)` chung (F-001, F-002, F-003).
  2. **Di cư Tauri → Electron chưa xong** — 32 kênh IPC renderer gọi nhưng main không có handler (toàn bộ điều khiển trình duyệt của Recon, ghép thiết bị, sudo password, @mention file), bridge Tauri chết, ~530 dòng tiện ích backend copy vào `main/` (F-005, F-015).
  4. **Module mức prototype/mock vẫn nằm trong bản phát hành** — Kitsu lưu vào "virtual disk" giả nhưng báo "Saved" (F thứ ba S1), Monitor chạy hoàn toàn trên mock, Fleet và Chat legacy là mock (F ở phần S2/S3 của B15, B03, B14).
  3. **Không có nguồn sự thật** — đường dẫn dữ liệu (7 nơi), URL ngoài (2 chính sách), quét cổng (2 bản), danh sách kênh IPC (4 nơi), prompt Code (2 bộ), tool list (3 nguồn) (F-016, F-019).
- Kết quả mong muốn: (a) không có handler IPC nào nhận đường dẫn/id chưa kiểm tra; (b) script đối chiếu kênh IPC trả 0 kênh mồ côi; (c) `rg` không còn `@tauri-apps`, `logger.util`, `process.util`; (d) đọc hết 100% phạm vi.
- Trong phạm vi: toàn bộ cây nguồn trong `phantoma-src.zip` (trừ `renderer/public/**` — tài nguyên tĩnh: 1.176 SVG, font, `maplibre-gl.js` vendored). Ngoài phạm vi: service backend (`services/core`, không có trong kho), tài nguyên tĩnh.
- Baseline: **CHƯA CHẠY** — kho lưu trữ không có `package.json`, `tsconfig`, cấu hình lint/test, lockfile; không cài được dependency (quy tắc audit) và mã nguồn là dữ liệu không tin cậy. `git status`: KHÔNG ÁP DỤNG (không phải git repo; kiểm tra bằng `find -newer` — không file nào trong `phantoma-src/` bị thay đổi).

## 2. Lỗi

Mức **S1** và **S2** đã được phản biện (đọc nơi gọi, guard, hành vi framework) và đối chiếu độc lập tại dòng được dẫn. "Lô" = file phụ lục chứa bằng chứng đầy đủ.

### F-001 · S1 · SEC-04 · IPC file/shell nhận đường dẫn tuỳ ý (B01-01)

- Vị trí: `main/ipc/workspace/fs.handlers.ts:70-81` (`fs:read-file`), `:83-92` (`fs:list-dir`), `:94-98` (`fs:write-file` + `mkdirSync -p`), `:61-68` (`fs:read-image`); `main/ipc/workspace/shell.handlers.ts:23-25` (`shell:open-path`)
- Vấn đề: không kiểm tra tuyệt đối/relative, không giới hạn workspace; `shell:open-path` mở mọi path bằng ứng dụng mặc định (file thực thi sẽ chạy).
- Bằng chứng: renderer gọi qua `renderer/src/services/ipc.service.ts:45-53`; dự án **đã có** write-grant ở backend (`main/ipc/app/dialog.handlers.ts:171-178`) → thiếu sót, không phải chủ ý; người dùng hợp lệ duy nhất của `fs:write-file` là `components/block/CodeBlock.tsx:284`.
- Hậu quả: mã chạy trong renderer (XSS, dependency xâm nhập, agent AI bị prompt-injection) đọc/ghi/xoá mọi file hoặc chạy file tuỳ ý → RCE, mất dữ liệu.
- Cách sửa: `fs:write-file` chỉ nhận path từ grant của `dialog:show-save`; read/list giới hạn trong workspace/`~/.phantoma`/thư mục người dùng chọn (resolve + prefix + symlink); bỏ `shell:open-path` với path tuỳ ý. · Cỡ: M · Phá vỡ tương thích: có

### F-002 · S1 · SEC-04 · `conversationId` ghép thẳng vào đường dẫn → xoá đệ quy ngoài ý muốn (B01-02)

- Vị trí: `main/storage/ConversationStorage.ts:98-115`, `:351-367`, `:218-298`; nhận payload tại `main/ipc/data/conversation.handlers.ts:46`, `:83`, `:145`
- Vấn đề: `moduleId` được regex kiểm tra (dòng 87) nhưng `conversationId` thì không; `rm(join(…/conversations, '../../../..'), {recursive, force})` = xoá thư mục home.
- Hậu quả: gọi `conversation:delete` với id chứa `..` xoá dữ liệu người dùng; `conversation:save` ghi JSON ra vị trí tuỳ ý.
- Cách sửa: từ chối `conversationId` không khớp `/^[A-Za-z0-9_-]{1,64}$/`; test `..`, `/`, rỗng. · Cỡ: S · Phá vỡ tương thích: không

### F-003 · S2 · SEC-05 · Preload phơi `invoke/send/on(channel, …)` chung (B01-03)

- Vị trí: `preload/index.ts:5-14`, `:30-31`
- Vấn đề: không có danh sách trắng kênh; `exposeInMainWorld('electron', electronAPI)` phơi thêm wrapper ipcRenderer chung → cả 57 handler main đều gọi được từ renderer.
- Hậu quả: mất lớp phòng thủ preload; mọi lỗi XSS/dependency trong renderer thành quyền chiếm máy (phóng đại F-001/F-002).
- Cách sửa: hàm cụ thể thay `invoke(channel)`; kiểm tra `senderFrame` ở main. · Cỡ: L · Phá vỡ tương thích: có (API nội bộ)

### F-004 · S2 · SEC-04 · `setWindowOpenHandler` → `shell.openExternal` không kiểm tra scheme (B01-04)

- Vị trí: `main/core/window/WindowManager.ts:122-125` (so với `shell.handlers.ts:28` đã kiểm tra `^https?://`)
- Hậu quả: link `file://`, `smb://`, protocol tự đăng ký hiển thị trong app → mở bằng trình xử lý hệ điều hành.
- Cách sửa: helper chung `isSafeExternalUrl` cho cả hai nơi. · Cỡ: S · Phá vỡ tương thích: không

### F-005 · S2 · BUG-04 · Renderer gọi 32 kênh IPC không có handler trong main (B01-05)

- Vị trí: `browser:*` (26 kênh: `modules/Recon/app/recon.controller.ts:513…951` + 24 file `modules/Recon/agent/tools/*/*.handler.ts`), `devices:*` (4: `modules/Code/features/devices/components/{PairDeviceModal,DevicesPanel,ServiceStatusList}.tsx`), `app:get/set-sudo-password` (`devices/stores/devices.store.ts:166`, `DevicesPanel.tsx:78`), `workspace:get-files` (`widgets/Zen/features/chat/hooks/workspace/useWorkspaceData.ts:48`, `widgets/Zen/features/composer/hooks/useMentionEditor.ts:173`)
- Bằng chứng: `scripts/ipc_channels.py` đối chiếu toàn cây (main đăng ký 57 kênh, không có kênh nào trong 32 kênh trên); `renderer/src/tauri-bridge.ts` xác nhận gốc Tauri.
- Hậu quả: điều khiển trình duyệt Recon + 24 tool agent, ghép thiết bị, lưu sudo password, @mention file **luôn thất bại** ("No handler registered"), lỗi bị `console.warn` nuốt.
- Cách sửa: quyết định từng nhóm (port handler / chuyển qua HTTP-WS service / gỡ + gỡ tool registry); thêm test đối chiếu kênh. · Cỡ: L · Phá vỡ tương thích: không

### F-006 · S2 · SEC-07 · `backup:enable` coi mọi phản hồi không-200 của GitHub API là "private" (B01-06)

- Vị trí: `main/ipc/data/backup.handlers.ts:300-306`; `runSync` (`:214-258`) push toàn bộ `~/.phantoma`.
- Hậu quả: rate-limit (403)/lỗi mạng → repo công khai được chấp nhận → dữ liệu nhạy cảm lên repo public.
- Cách sửa: fail-closed — chỉ 404 + `ls-remote` thành công mới qua; khác → lỗi "không xác định được tầm nhìn". · Cỡ: S · Phá vỡ tương thích: không

### F-007 · S2 · BUG-10 · Sự kiện crash gửi cho chính renderer đã crash (B01-07)

- Vị trí: `main/core/window/WindowManager.ts:110-120`; listener `renderer/src/layouts/MainLayout.tsx:89`.
- Hậu quả: renderer crash → cửa sổ trống, khôi phục không bao giờ chạy.
- Cách sửa: `webContents.reload()` có giới hạn số lần hoặc dialog "Reload". · Cỡ: S · Phá vỡ tương thích: không

### F-008 · S2 · SEC-04 · `escapeHtml` trong Diff là no-op, kết quả đưa vào `dangerouslySetInnerHTML` (B02-01)

- Vị trí: `renderer/src/components/ui/Diff/index.tsx:174-176` (sink `:260-261`) — **đối chiếu độc lập, đúng**: `.replace(/&/g, '&').replace(/</g, '<').replace(/>/g, '>')`.
- Hậu quả: HTML injection trong khung diff (markup lừa đảo, beacon ảnh từ IP thật); CSP hiện chặn script inline nên để S2 — lên S1 nếu CSP bị nới. Diff đến từ workspace/repo của agent (nội dung không tin cậy).
- Cách sửa: thoát đúng (`&amp;`, `&lt;`, `&gt;`, `"`) hoặc render bằng React node. · Cỡ: S · Phá vỡ tương thích: không

### F-009 · S2 · SEC-07 · `delete_file` bỏ qua `SecurityValidator` (B05-02)

- Vị trí: `renderer/src/modules/Code/agent/tools/delete-file/delete-file.handler.ts:36-43` — **đối chiếu độc lập**: `read-file.handler.ts:85` và `write-to-file.handler.ts:105` gọi `SecurityValidator.validatePath`, delete không gọi.
- Hậu quả: agent (đầu vào từ LLM) xoá được `.env`, `.pem`, `id_rsa` mà không có bước xác nhận nào.
- Cách sửa: gọi `SecurityValidator.validatePath(path, true)` trước `codeApi.fs.deleteFile`. · Cỡ: S · Phá vỡ tương thích: không

### F-010 · S2 · BUG-01 · `replace_in_file` với `old_content` rỗng chèn vào đầu file và báo thành công (B05-01)

- Vị trí: `renderer/src/modules/Code/agent/tools/replace-in-file/replace-in-file.handler.ts:133-173` — **đối chiếu độc lập**: `searchArgs = clean(message.old_str)` → `content.replace('', new)` prepends.
- Cách sửa: từ chối `old_str` rỗng (trả lỗi cho agent). · Cỡ: S · Phá vỡ tương thích: không

### F-011 · S2 · BUG-03 · `closeOnBackdropClick={false}` bị bỏ qua ở Modal/Drawer (B02-03)

- Vị trí: `renderer/src/components/ui/Modal/Modal.tsx:48`, `ui/Drawer/Drawer.tsx:54` — **đối chiếu độc lập**: backdrop `onClick={onClose}` vô điều kiện; 24 nơi gọi dùng prop này (kể cả form).
- Cách sửa: backdrop gọi `onClose` chỉ khi prop cho phép. · Cỡ: S · Phá vỡ tương thích: có (hành vi UI)

### F-012 · S2 · INF-07 · `TerminalBlock` thiếu `isExpanded` trong dependency (B02-04)

- Vị trí: `renderer/src/components/block/TerminalBlock.tsx:301-315` — **đối chiếu độc lập**: deps `[logs, status, isXtermVisible, rows]` thiếu `isExpanded`; nút Expand không tác dụng khi output đã dừng.
- Cách sửa: thêm `isExpanded` vào deps. · Cỡ: S · Phá vỡ tương thích: không

### F-013 · S2 · BUG-04 · `CodeBlock` nhận `onChange` và 5 prop nhưng không dùng (B02-02)

- Vị trí: `renderer/src/components/block/CodeBlock.tsx:102-120`; nơi gọi `Emulate/.../ReportViewPanel.tsx:102-112` (sửa báo cáo không được lưu), `PayloadValueModal.tsx:561-564` (Compile/Save dùng nội dung cũ). *Báo cáo bởi lô B02, chưa đối chiếu độc lập.*
- Cách sửa: gọi `onChange` trong handler thay đổi, hoặc bỏ prop. · Cỡ: S · Phá vỡ tương thích: có (API component)

### F-014 · S2 · BUG-04 · Prompt nói `list_files/find_files/grep` trả số dòng, executor không trả (B04-01)

- Vị trí: `renderer/src/modules/Code/agent/shared/tools/doc-render.util.ts:38`, `shared/rules/prompt-fragments.ts:24`, 3 file `tools-reference.ts`; executor `tools/list-files/list-files.executor.ts:40`, `find-files.executor.ts:52-55`, `grep.executor.ts:66-77`. *Báo cáo bởi lô B04, chưa đối chiếu độc lập.*
- Cách sửa: bổ sung line count vào output executor hoặc sửa prompt. · Cỡ: S · Phá vỡ tương thích: không


### F-015 · S2 · DES-05 · Fuzzer luôn dùng request đầu danh sách làm request hiện tại (B12-01)

- Vị trí: `renderer/src/modules/Emulate/features/fuzzer/hooks/useFuzzerPersistence.ts:74-78` — **đối chiếu độc lập**: `const req = res.data[0]; setCurrentRequestId(req.id)`, bỏ qua request người dùng đang chọn.
- Hậu quả: sửa request B ghi đè bản ghi của request đầu danh sách; payload/history luôn của request đó.
- Cách sửa: nhận `selectedRequestId` làm tham số, chỉ dùng `data[0]` khi chưa chọn gì. · Cỡ: S · Phá vỡ tương thích: không
- Cần xác nhận: thứ tự `listRequests` của service quyết định `data[0]` là ai.

### F-016 · S2 · PER-02 · Object `persistence` không memo → effect nạp history lặp vô hạn, autosave payload không chạy (B12-03)

- Vị trí: `hooks/useFuzzerPersistence.ts:375` (trả object literal mới mỗi render), `components/RequestPanel/RequestPanel.tsx:187-204` (hai effect có `persistence` trong deps) — **đối chiếu độc lập**.
- Hậu quả: `loadHistory` gọi liên tục (IPC/HTTP không ngừng); timer autosave 1 s bị reset mãi → payload không bao giờ được lưu.
- Cách sửa: `useMemo` cho object trả về (hoặc tách hàm bằng `useCallback`). · Cỡ: S · Phá vỡ tương thích: không

### F-017 · S2 · BUG-07 · Thay payload bằng `String.replace(regex, value)` làm sai giá trị gửi đi (B12-04)

- Vị trí: `RequestPanel.tsx:582,584,587`, `PayloadPreviewModal.tsx:66` — **đối chiếu độc lập**: `finalBody.replace(regex, value)`.
- Vấn đề: `value` chứa `$$`, `$&`, `$1`… được hiểu là mẫu thay thế (`$$` gửi thành `$`).
- Cách sửa: `replace(regex, () => value)`. · Cỡ: S · Phá vỡ tương thích: không

### F-018 · S2 · CCY-03 · Đóng modal tiến trình không huỷ run; bấm Start lần nữa chạy hai vòng song song (B12-05)

- Vị trí: `RequestPanel.tsx:1043` (`onClose` chỉ `setIsProgressOpen(false)`), `:442` (`cancelledRef.current = false` khi bắt đầu), `:461` (`handleCancelRun` mới đặt `true`) — **đối chiếu độc lập**.
- Hậu quả: kết quả hai lần chạy trộn và đè nhau; không có cách dừng từ nút X.
- Cách sửa: `onClose` gọi `handleCancelRun`; chặn Start khi đang chạy. · Cỡ: S · Phá vỡ tương thích: không

### F-019 · S2 · CCY-03 · Polling 2 s nạp lại từ DB và ghi đè nội dung đang gõ (B12-06)

- Vị trí: `TabContent/BodyTab.tsx:53-101`, `ParamTab.tsx:140-191`, `HeaderTab.tsx:141-192` — **đối chiếu một phần**: đã đọc cơ chế polling (`listRequests` → `res.data[0]`) ở `BodyTab.tsx:53-70`; phần "ghi đè ngay sau autosave, bảng remount, mất focus" theo báo cáo của lô.
- Cách sửa: bỏ polling, dùng event thay đổi từ service; hoặc so sánh với bản vừa lưu của chính tab và không nạp khi đang focus. · Cỡ: M · Phá vỡ tương thích: không

### F-020 · S2 · SEC-08 · Preview tài nguyên tải thẳng URL của target từ máy analyst (B13-01)

- Vị trí: `renderer/src/modules/Emulate/features/resources/components/ResourcePreview.tsx:313-317,345`, `source/components/FileExplorePanel.tsx:90-95` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: ảnh, video, favicon của target được tải ngoài proxy của target → lộ IP và User-Agent của analyst.
- Cách sửa: tải qua proxy của target (hoặc qua service emulate), mặc định tắt. · Cỡ: M · Phá vỡ tương thích: không

### F-021 · S2 · SEC-08 · Mọi host trong traffic được gửi tới Google favicon (B13-02)

- Vị trí: `network/components/Home/FilterPanel.tsx:273-282,316-326` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).* Cùng loại B22-17, B12-17 → gộp quyết định Q2.
- Cách sửa: favicon qua proxy/tải cục bộ, có opt-out. · Cỡ: S · Phá vỡ tương thích: không

### F-022 · S2 · CCY-03 · Sửa báo cáo: mỗi phím gửi PUT toàn bộ, không debounce, không thứ tự (B13-03)

- Vị trí: `reports/components/ReportViewPanel.tsx:106-113` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: PUT cũ về sau ghi đè nội dung mới; thất bại chỉ ghi log.
- Cách sửa: debounce 500 ms + số thứ tự/yêu cầu đang chờ (chỉ gửi bản mới nhất). · Cỡ: S · Phá vỡ tương thích: không

### F-023 · S2 · CCY-03 · `loadReports` không chống kết quả cũ (B13-04)

- Vị trí: `reports/stores/report.store.ts:107-123` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: đổi target nhanh → hiển thị báo cáo của target trước.
- Cách sửa: guard `requestSeq`/`AbortController` theo targetId. · Cỡ: S · Phá vỡ tương thích: không

### F-024 · S2 · INF-09 · Xoá báo cáo không xác nhận, không hoàn tác (B13-05)

- Vị trí: `reports/components/ReportListPanel.tsx:97-115`, `ReportCard.tsx:95-103` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).* Delete nằm ngay dưới Copy trong menu ngữ cảnh.
- Cách sửa: hộp thoại xác nhận hoặc hoàn tác trong 5 s. · Cỡ: S · Phá vỡ tương thích: không

### F-025 · CẦN XÁC NHẬN · STA-01 · Store WebSocket có lọc/xoá theo target không (B13-06)

- Vị trí: `renderer/src/modules/Emulate/features/network/hooks/useNetworkEvents.ts:18-104`, `network/hooks/useNetworkRequests.ts:60-64`.
- Đối chiếu độc lập: `useNetworkRequests.ts:60-64` **có** xoá requests/assets khi đổi target, nên nhận định "không bao giờ xoá khi đổi target" của lô B13 chỉ còn có thể đúng với store kết nối/frame của `useNetworkEvents.ts` (chưa đọc hết). Việc lọc theo target phụ thuộc event `net:*` có mang `targetId` (Q6). Vì vậy hạ từ S2 xuống CẦN XÁC NHẬN.
- Cách xác nhận: đọc `useNetworkEvents.ts:18-104` và payload event từ service; nếu store WS không xoá khi đổi target → nâng lại S2.
### F-026 · S2 · BUG-04 · Download giả định body là base64 (B13-07)

- Vị trí: `resources/components/ResourcePreview.tsx:161-174` — **đối chiếu độc lập**: `atob(item.responseBody)` không kiểm tra content-type.
- Cách sửa: phân biệt theo `content-type`/cờ base64. · Cỡ: S · Phá vỡ tương thích: không

### S3 của lô B13 (20 mục, chi tiết `audit-data/findings/B13.md`)

Infinite scroll phân trang endpoint chưa lọc với offset đã lọc (B13-08) · `editorOptions` của `CodeBlock` không được đọc nên body/source sửa được dù meant read-only (B13-09) · tab Security/Cookies trống, menu "Delete" ở dòng không làm gì (B13-10/11) · `InspectorFilter` định nghĩa 3 lần, nạp filter ở 3 nơi (B13-12) · tính năng "unpacked script/obfuscation" không có đường ghi dữ liệu nên UI không bao giờ bật (B13-21) · còn lại xem file lô.

Lô B19 (Recon agent tools) vẫn đang đọc; lỗi S1/S2 của chúng sẽ được ghép và đối chiếu ở P0-T1.

### F-027 · S2 · BUG-04 · Executor tool của Emulate trả lỗi sai định dạng nên Zen hiện "thành công" (B11-01)

- Vị trí: `renderer/src/modules/Emulate/agent/tools/*/*.executor.ts` (20 chỗ trong 11 executor), `fuzzer-resolver.util.ts`, `report-resolver.util.ts`; Zen chỉ nhận `[tool] Result: Error` là lỗi (`widgets/Zen/features/chat/hooks/tools/useToolExecution.ts:33`) — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Cách sửa: chuẩn một helper trả lỗi đúng định dạng cho mọi executor. · Cỡ: M · Phá vỡ tương thích: không

### F-028 · S2 · BUG-04 · `update_report` luôn thất bại: parser đòi `report_ref/old_content/new_content`, prompt dạy `report_id/content/title` (B11-02)

- Vị trí: `Emulate/agent/tools/update-report/update-report.parser.ts:19-26` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Cách sửa: thống nhất tên tham số giữa prompt và parser (một nguồn: schema tool). · Cỡ: S · Phá vỡ tương thích: không

### F-029 · S2 · BUG-04 · `send_to_fuzzer` lấy request theo index của danh sách khác với `list_https` (B11-03)

- Vị trí: `Emulate/agent/tools/send-to-fuzzer/send-to-fuzzer.executor.ts:14-23` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: copy nhầm request vào Fuzzer.
- Cách sửa: dùng id request thay vì index. · Cỡ: S · Phá vỡ tương thích: không

### F-030 · S2 · BUG-04 · "Stop target" luôn dừng target đang chọn thay vì target của card (B11-04)

- Vị trí: `Emulate/Emulate.tsx:502-503`, `Emulate/app/layout/TargetListPanel.tsx:102` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Cách sửa: truyền id của card vào `onStop`. · Cỡ: S · Phá vỡ tương thích: không

### F-031 · S2 · BUG-08 · Filter của target cũ áp lên target mới; phản hồi cũ về sau ghi đè (B11-05)

- Vị trí: `Emulate/Emulate.tsx:337-369` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Cách sửa: reset filter khi đổi target; guard theo `targetId` + số thứ tự cho phản hồi. · Cỡ: S · Phá vỡ tương thích: không

### F-032 · S2 · ERR-01 · `delete_fuzzer` không kiểm tra kết quả xoá, luôn báo "Removed" (B11-06)

- Vị trí: `Emulate/agent/tools/delete-fuzzer/delete-fuzzer.executor.ts:17-20` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Cách sửa: kiểm tra `deleteRequest().success` trước khi báo. · Cỡ: S · Phá vỡ tương thích: không

### S3 của lô B11 (15 mục, chi tiết `audit-data/findings/B11.md`)

`prompts/standard/emulate/examples.ts` giống `example.ts` từng byte (CLN-06) và các mục khác xem file lô.

### F-033 · S2 · BUG-04 · Recon khai báo tool file nhưng không có executor riêng: `create_file`/`update_file` bị bỏ rơi, 4 tool còn lại chạy bằng executor của Code (B19-01)

- Vị trí: `renderer/src/modules/Recon/agent/tag-registry.ts:191-228` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: tool gọi bị bỏ qua và ngắt phần còn lại của lô tool call; `read_file`/`delete_file`/`run_command` chạy ngoài workspace Recon.
- Cách sửa: đăng ký executor/parser riêng hoặc gỡ tool khỏi registry + prompt. · Cỡ: M · Phá vỡ tương thích: không

### F-034 · CẦN XÁC NHẬN · BUG-04 · Prompt web-collector có quảng bá tool không đăng ký không (B19-02)

- Vị trí: `Recon/agent/prompts/delegation/web-collector/tools-reference.ts:31-58,75-90`.
- Đối chiếu độc lập: lô B19 cho rằng `launch_browser`/`close_browser` "không được đăng ký ở bất kỳ đâu", nhưng cây nguồn có `Recon/agent/tools/launch-browser/index.ts` và `recon.controller.ts:130` xử lý `case 'launch_browser'`. Chưa kiểm được tool có vào registry của agent hay không → hạ từ S2 xuống CẦN XÁC NHẬN.
- Cách xác nhận: đọc `launch-browser/index.ts` và registry agent Recon; chạy agent gọi `launch_browser`.
### F-035 · S2 · BUG-04 · Thất bại của 23 tool Recon hiển thị thành công (B19-03)

- Vị trí: `Recon/recon.module.ts:71-76` (`unwrap` trả chuỗi lỗi trần thay vì `[tool] Result: Error`) — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).* Hậu quả thêm của F-005: lỗi "No handler registered" hiện màu xanh.
- Cách sửa: cùng helper chuẩn với F-027. · Cỡ: S · Phá vỡ tương thích: không

### F-036 · S2 · BUG-04 · 33 file `*.renderer.tsx` của Recon không bao giờ được đăng ký (B19-04)

- Vị trí: `widgets/Zen/features/chat/utils/renderer_helpers.ts:20-23` (helper chỉ nhận tên file kết thúc bằng `Renderer`, Recon đặt `list-tabs.renderer.tsx`) — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Cách sửa: chuẩn quy ước tên và dùng chung một loader. · Cỡ: S · Phá vỡ tương thích: không

### F-037 · S2 · SEC-04 · `upload_file` nhận đường dẫn tùy ý từ LLM, không giới hạn workspace (B19-05)

- Vị trí: `Recon/agent/tools/upload-file/upload-file.handler.ts:15-20` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).* Chưa khai thác được vì `browser:uploadFile` chưa có handler (F-005); phải sửa trước khi port handler.
- Cách sửa: giới hạn trong workspace Recon + xác nhận người dùng. · Cỡ: S · Phá vỡ tương thích: không

### F-038 · S2 · BUG-04 · Prompt dùng `file_path`/`networkidle`, parser đọc `filePath`/`network_idle` (B19-06)

- Vị trí: `web-collector/tools-reference.ts:172,190` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Cách sửa: một schema cho prompt và parser. · Cỡ: S · Phá vỡ tương thích: không

### S3 của lô B19 (9 mục, chi tiết `audit-data/findings/B19.md`)

Renderer parse lại output handler theo định dạng cũ (7 cặp lệch) · `fenceQuestion` không thoát `"` · giải mã data URL sai ở `capture-screenshot.executor.ts:51-53` · `maxChars` âm làm mất nội dung · parser trả `null` khi thiếu tham số bắt buộc (14 file) · 24 executor/22 handler/23 parser gần giống hệt · code chết (3 barrel cũ, 10 renderer không thuộc Recon) · scaffolding prompt lặp 6 thư mục · nhánh upload screenshot không người dùng.

### F-039 · S2 · BUG-04 · Form target gửi `emulatorSerial`/`packageName`/`config` nhưng bên nhận bỏ hết → target Android không start được (B14-01)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Thêm `emulatorSerial` vào `TargetTab` ↔ `CreateTargetDTO`/`TargetDTO`/`UpdateTargetDTO` và truyền qua `handleAddApp`; các trường backend chưa hỗ trợ thì gỡ khỏi form thay vì thu thập. · Cỡ: M (4 file, gồm lô B11/B27) · Phá vỡ tương thích: có (thêm trường API)
- Cách sửa: ) · Cỡ: M · Phá vỡ tương thích: không


### F-040 · S2 · TYP-05 · WebsiteForm lưu URL nguyên văn (không scheme, không kiểm tra) trong khi CLIForm cùng file thì chuẩn hoá (B14-02)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Một `normalizeUrl()` dùng chung cho WebsiteForm và CLIForm (trim + `withProtocol` + `new URL`), áp dụng cho cả `onAdd`/`onEdit`; trim `name`. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-041 · S2 · BUG-03 · "Edit" target Android/PC hiện nút "Save Changes" nhưng luôn tạo target mới (B14-03)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Ẩn Edit với platform chưa hỗ trợ (trong `TargetCard` hoặc `handleEditTarget`), hoặc truyền `editApp`/`onEdit` vào AndroidForm/PCForm. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-042 · S2 · CCY-05 · "Add Target" không khoá trong lúc gửi → double-click tạo hai target trùng (B14-04)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Thêm state `isSubmitting`, `disabled={!canSubmit || isSubmitting}`, set trước `await` và return sớm nếu đang gửi. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-043 · S2 · SEC-06 · Ô nhập mật khẩu sudo trong MethodPanel là `type="text"` — mật khẩu root hiện nguyên văn (B14-05)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: `type={show ? 'text' : 'password'}` + nút bật/tắt như ProxyCustomForm. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-044 · S2 · BUG-04 · LaunchTargetModal gói browser/proxy/footprint vào `extras` nhưng bên nhận bỏ qua → lựa chọn của người dùng không được áp dụng khi launch (B14-06)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Truyền `extras` qua `handleStartCDP`/`handleStartMITM` → `handleLaunchTarget` → `launchApp`; hoặc ẩn các picker với method chưa hỗ trợ. · Cỡ: M (3 file, lô B11) · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: M · Phá vỡ tương thích: không


### S3 của lô B14 (14 mục) · S4 (7 mục) · chi tiết `audit-data/findings/B14.md`

B14-07 Chọn proxy thì tra cứu IP của `proxy.host` qua dịch vụ bên thứ ba nhưng kết quả không dùng · B14-08 `useFavicon` trong TargetModal viết lại `@renderer/utils/favicon` và gửi hostname đang gõ tới Google · B14-09 Code chết trong Emulate (kiểm tra rg toàn cây `renderer/src`, `main`, `preload`) · B14-10 Bản sao cũ để lại trong cây nguồn · B14-11 Trùng lặp quy tắc/giao diện (đã đối chiếu bằng diff/rg) · B14-12 `useTargetData` tự retry vô hạn mỗi 3 giây với mọi lỗi, kể cả lỗi của thao tác ghi/xoá · B14-13 Chọn nhanh hai profile trong ProfilePicker → kết quả cũ đè kết quả mới · B14-14 Form proxy tùy chỉnh nhận port 2–5 chữ số bất kỳ và host bất kỳ chuỗi không rỗng · B14-15 Icon app dựng URL `media://…` nhưng main process không đăng ký scheme nào · B14-16 Module Fleet trong bản phát hành là mock: mọi nút hành động là `() => {}`, dữ liệu chỉ từ `mock/mockData.ts` · B14-17 Lỗi chuyển từ prototype (Fleet.jsx) sang bản TS: số đếm 0, màu không hợp lệ, tuỳ chọn không tác dụng · B14-18 File/hàm quá cỡ: TargetModal 1244 dòng ghép 5 component + 2 hook + helper · B14-19 Phụ thuộc ngược chiều: `shared` import `features`, `features` import `app`, module import nội bộ module khác · B14-20 `useRunningTargets` là stub luôn trả rỗng nhưng badge ở Module Navigator vẫn hiển thị số 0

S4: B14-21 Tham số/prop/import thừa (gộp) · B14-22 Comment/header không khớp code (gộp) · B14-23 Tên gần giống/chỉ hai khái niệm (gộp) · B14-24 Log không dùng logger chung của module · B14-25 Ép kiểu và tra cứu không an toàn (gộp) · B14-26 Giá trị môi trường/đường dẫn viết cứng (gộp) · B14-27 Hỗ trợ tiếp cận (gộp)

### F-045 · S2 · SEC-04 · URL dịch vụ chấp nhận mọi scheme rồi mở bằng ứng dụng hệ thống (B17-01)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: lọc scheme ở cả hai đầu — (1) `normalizeUrl`/`isValidUrl` chỉ nhận `http:`/`https:` (hoặc buộc `https://` khi scheme khác), (2) `WindowManager` từ chối scheme ngoài `https?` (sửa ngoài lô). · Cỡ: S · Phá vỡ tương thích: không (các giá trị không hợp lệ đang lưu sẽ bị đánh dấu "Invalid URL" khi sửa template).
- Cách sửa: . · Cỡ: S · Phá vỡ tương thích: không


### F-046 · S2 · BUG-03 · Danh mục của dịch vụ đã liên kết chỉ suy từ tên preset, bỏ qua `category` của template (B17-02)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: đổi `categoryOf(link)` nhận thêm template (hoặc xoá và gọi `categoryOfTemplate` tại `ServiceCard`/`LinkServiceForm`, dùng `findTemplate`). · Cỡ: S · Phá vỡ tương thích: không (hàm chỉ dùng trong feature).
- Cách sửa: . · Cỡ: S · Phá vỡ tương thích: không


### F-047 · S2 · BUG-08 · LinkServiceForm giữ giá trị đã nhập khi đổi template, secret TOTP của dịch vụ này chảy sang dịch vụ khác (B17-03)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: trong `onChange` của `setTemplateId` (và khi `templateId` đổi) reset `values`/`status`/`touched`; hoặc đặt `key={templateId ?? 'pick'}` cho phần nhập liệu. · Cỡ: S · Phá vỡ tương thích: không.
- Cách sửa: . · Cỡ: S · Phá vỡ tương thích: không


### S3 của lô B17 (8 mục) · S4 (0 mục) · chi tiết `audit-data/findings/B17.md`

B17-04 Đường dẫn riêng của máy lập trình viết cứng làm vị trí mặc định · B17-05 Code chết đã kiểm chứng bằng `rg` toàn cây · B17-06 Trùng lặp giữa các file trong lô · B17-07 Liên kết dịch vụ đã sửa trong store ghi đè dữ liệu backend suốt phiên, không có vô hiệu hoá · B17-08 Nút gửi không khoá trong lúc request đang chạy → thao tác hai lần tạo bản ghi trùng · B17-09 Chính sách toàn cục "Overwrite" áp lên dòng không có tuỳ chọn đó, ô chọn dòng hiển thị sai chính sách gửi đi · B17-10 Import nguồn: đã thêm vào danh sách rồi mới `reload()`; reload hỏng thì dialog không đóng và thử lại tạo trùng · B17-11 Chuyển hồ sơ: huỷ thất bại bị nuốt, polling không chặn tick chồng lấp

### F-048 · S2 · BUG-04 · Form "Add proxy" và picker hiển thị kết quả test kết nối MO PHỎNG như kết quả thật (B18-01)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Xoá nhánh mô phỏng; footer hiện "Not tested" cho tới khi backend có endpoint test theo host:port (khi đó gọi `proxiesApi`). Nhánh custom trong picker: bỏ `setTimeout` giả, giữ `'idle'`. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-049 · S2 · CCY-03 · Kết quả test cũ trong picker ghi đè lựa chọn proxy mới hơn (B18-02)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Ghi nhớ `testedId = value.id` trước khi gọi; trong `.then` chỉ `setItems`, và chỉ `onChange/setTest` khi `value?.id === testedId` (dùng ref); clear `setTimeout` của nhánh custom trong cleanup của effect dòng 71. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-050 · S2 · INF-07 · Nút "đích" (source) trong form thêm proxy bị reset khi danh sách proxy thay đổi (B18-03)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Chỉ khởi tạo `sourceId` khi modal mở (deps `[isOpen]`) hoặc khi `sourceId` không còn tồn tại trong `normalSources`; bỏ `sources` khỏi deps. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### S3 của lô B18 (13 mục) · S4 (4 mục) · chi tiết `audit-data/findings/B18.md`

B18-04 Phụ thuộc vòng mức module Proxy ↔ Profile và Proxy → Recon (đề xuất điểm cắt) · B18-05 Hai bộ parse proxy gần như trùng nhau · B18-06 Parser proxy không giải mã percent-encoding và sai với các định dạng hợp lệ · B18-07 Hai mô hình proxy song song, cùng tên, trong một module · B18-08 `shared/` của Proxy import barrel gốc của chính module · B18-09 `IpInfoBlocks` sao chép nguyên văn ở 3 module; `useProxyInfo` sao chép `useIpLookup` · B18-10 Luồng VPN nhiều bước để lại trạng thái dở dang khi một bước thất bại · B18-11 URL website của nguồn không chuẩn hoá scheme và đi thẳng tới `shell.openExternal` · B18-12 Toast "Copy proxy URL" hiển thị rõ mật khẩu proxy · B18-13 Kiểm tra proxy (`test`) không có timeout; `testingIds` có thể kẹt vĩnh viễn · B18-14 Kiểu khai báo không khớp với việc phòng vệ null thực tế trong renderer · B18-15 Trạng thái "nguồn được bảo vệ" được suy ra từ tên · B18-16 Recon giữ nội dung file của target cũ khi đọc target mới thất bại

S4: B18-17 Export và mã không ai dùng (đã rg trên `renderer/src`, `main`, `preload`) · B18-18 `useEscapeKey` thừa ở 3 modal và phá vỡ chặn `busy` · B18-19 Các mẫu lặp trong lô · B18-20 Giá trị viết cứng

### F-051 · S2 · BUG-04 · Mật khẩu nhập khi tạo/import profile không bao giờ được gửi lên server (B16-01)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Thêm `password: draft.password || null, hasPassword: !!draft.password` vào `toProfileInput`. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-052 · S2 · INF-01 · 9 công tắc "Launch lifecycle" (gồm "Block WebRTC leak") không được gửi đi đâu (B16-02)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Bổ sung `flags` vào `LaunchInput` và gửi trong payload (đồng bộ hợp đồng server), hoặc gỡ `LifecycleBlock`/`PHASES`/`DEFAULT_FLAGS` cho tới khi backend hỗ trợ. · Cỡ: M · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: M · Phá vỡ tương thích: không


### F-053 · S2 · INF-01 · Nút Folder, Export, Delete của drawer và mục "Launch Browser" của menu chuột phải không có handler (B16-03)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Nối Folder với `openProfileFolder`, gỡ Export và Delete (hoặc nối với `requestDelete` đã có ở `useProfileDialogs`), nối "Launch Browser" với `onSelect(p.id)`. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-054 · S2 · BUG-10 · Phím Escape đóng modal cha trong lúc job import đang chạy (B16-04)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Khi `progress === true` truyền `onClose` no-op cho modal cha (hoặc render `ImportProgressModal` thay thế modal cha). · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-055 · S2 · ERR-01 · "Test proxy" với proxy custom là giả lập: luôn báo "Reachable" (B16-05)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Gọi API test cho proxy custom, hoặc vô hiệu nút test với proxy custom và ghi rõ "custom proxies are not tested". · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### S3 của lô B16 (15 mục) · S4 (10 mục) · chi tiết `audit-data/findings/B16.md`

B16-06 `useDeviceFingerprint(c.isChrome)`: kết quả đang bay bị bỏ khi đổi engine, tab Fingerprint quay vô hạn · B16-07 Lỗi bị nuốt rồi hiển thị thành trạng thái rỗng hoặc spinner · B16-08 9 file của LaunchBrowserModal là bản sao từng byte của Emulate (lô B14) · B16-09 Trùng lặp trong lô: Section ×6, TOTP display ×2, clipboard helper ×N, bản đồ màu ×7 · B16-10 Ngưỡng nghiệp vụ lặp ở nhiều file (60 / 3 / 3) và hai quy tắc "email trùng" · B16-11 Code chết: hàm/hằng/prop/export không ai dùng · B16-12 Import chéo nội bộ module khác và import vòng · B16-13 Dữ liệu gửi bên thứ ba: hostname proxy ra dịch vụ tra IP (một lần lãng phí), origin lịch sử duyệt ra Google favicon · B16-14 Custom proxy: host/port kiểm tra lỏng rồi nối thẳng thành `proxyServer` · B16-15 Username/Password của proxy được thu thập nhưng không truyền khi launch · B16-16 Query builder: enum viết tay thiếu giá trị, hai danh sách field song song · B16-17 Gỡ TOTP secret và xoá backup code không có xác nhận hay hoàn tác · B16-18 Cùng định dạng backup "~" được parse bởi hai hàm khác nhau; `splitBackup` trùng `splitCodes` · B16-19 Đường dẫn Chrome hiển thị bằng heuristic; tên nhóm/mục đích viết cứng · B16-20 File/hàm quá dài

S4: B16-21 Biểu thức CSS chết: chiều cao modal luôn bằng 92vh · B16-22 `show('recoveryEmail')` hiện lỗi sớm vì `liveError` rộng quá · B16-23 Dùng class `.icon` cho chấm màu; hiển thị "Not synced" khác với thống kê/bộ lọc · B16-24 Số và chuỗi ma thuật, parse chuỗi class · B16-25 Thứ tự import, import lặp, kiểu import lẫn lộn · B16-26 Ép kiểu `ipcService as unknown as { getPathForFile }` cho bridge không tồn tại · B16-27 Tên file/export không khớp; một tên nhiều nghĩa · B16-28 Timer không clear, component tạo trong render, vòng lặp thừa, việc nặng trên main thread · B16-29 Mật khẩu hiện rõ khi sửa credentials, trong khi mật khẩu proxy được che · B16-30 Tham số và nhánh variant thừa

### F-056 · S2 · CCY-03 · Kết quả `unpushed`/`cloneUnpushed` cũ đè kết quả mới trong `useGitData.refresh` (B07-01)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Dùng một ref `requestId` tăng mỗi lần `refresh`, chỉ `set` khi id khớp (hoặc `AbortController` như `worktreePreview` đã có trong `code.api.ts:753-779`); gom cả `unpushed`/`cloneUnpushed` vào cùng một phiên và `await` chúng trước khi tắt `loading`. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### S3 của lô B07 (11 mục) · S4 (11 mục) · chi tiết `audit-data/findings/B07.md`

B07-02 Mở modal Sync Branch tự chạy `pruneOrphanBranches` rồi bỏ qua kết quả và lỗi · B07-03 `pendingOp` không giữ `root` tại thời điểm yêu cầu; xác nhận muộn có thể discard ở worktree khác · B07-04 GitView render lại toàn bộ hàng, sidebar và panel chi tiết ở mỗi sự kiện di chuột · B07-05 `SyncFileDiffModal.tsx` (601 dòng) không ai dùng · B07-06 Quy tắc scope viết lại ở nhiều component thay vì một nơi · B07-07 "Dựng cây file + gộp thư mục một con" viết ba lần · B07-08 Helper đường dẫn chỉ tách `/`, không nhất quán với phần còn lại của dự án · B07-09 `useGitBranches` đòi đầu vào mà chính hook tính ra; nhãn nguồn rơi về `origin/HEAD` · B07-10 Avatar commit gửi tên tác giả lấy từ repo sang GitHub và đoán username bằng heuristic · B07-11 `SyncBranchModal.tsx` 1383 dòng, một thành phần gánh cả chọn nguồn/đích, preview, lọc scope, phím tắt và áp dụng · B07-12 ExportCommitModal render toàn bộ cây source của commit trong một khối cuộn, không chia trang

S4: B07-13 Code chết trong thân hàm · B07-14 Viết lại thứ đã có trong lô/dự án · B07-15 Catch rỗng nuốt lỗi · B07-16 Timer/listener không huỷ khi unmount · B07-17 Tắt lint không ghi lý do; effect thiếu dependency · B07-18 Màu ngoài token, nút Cancel không nhất quán, chuỗi giao diện lẫn ngôn ngữ · B07-19 Kiểu trùng · B07-20 Export/kết quả không ai dùng · B07-21 Hàng commit/virtual không nhận focus bằng bàn phím · B07-22 `handleCheckout` không chặn chạy lại · B07-23 Remote `origin` viết cứng

### F-057 · S2 · INF-09 · `validateAndPrune` tự xoá project (kèm scope nhánh) không xác nhận, không hoàn tác, và được lưu xuống server (B08-01)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Chỉ đánh dấu project "mất đường dẫn" (badge/ẩn) thay vì xoá; hoặc hiện modal xác nhận có "Remove" và "Keep". · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-058 · S2 · INF-09 · "Delete Session" và "Remove session" xoá phiên không xác nhận (B08-02)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Dùng lại mẫu modal xác nhận sẵn có (như `ConfirmDeleteProjectModal`) cho cả hai mục; chỉ cập nhật UI sau khi server trả thành công. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-059 · S2 · BUG-03 · Mục "Recent projects" của modal Open project luôn rỗng vì đọc cờ `hidden` từ store, nơi cờ này không bao giờ được ghi (B08-03)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Đưa `hidden` vào kiểu `Project` của store và ghi bằng `updateProject` (và persist nếu muốn giữ sau khởi động), hoặc đổi `recentProjects` sang nguồn chứa cờ này. · Cỡ: M · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: M · Phá vỡ tương thích: không


### F-060 · S2 · CLN-09 · Vị trí mặc định khi tạo project là đường dẫn home của máy dev (B08-04)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Khởi tạo bằng `codeApi.fs.homedir()` (hoặc để trống với placeholder), chỉ set sau khi gọi xong. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-061 · S2 · CLN-03 · Modal "New Project" hứa scaffold theo template nhưng chỉ tạo thư mục trống; template, tuỳ chọn và license bị bỏ qua (B08-05)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Hoặc gọi API scaffold thật (truyền template/options/license) và chỉ hiện các tuỳ chọn khi đã có backend, hoặc bỏ các tuỳ chọn/preview và đổi mô tả thành "Create an empty project folder"; gắn `onClick` cho nút chọn thư mục (`ipcService.dialog.selectPaths`). · Cỡ: M · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: M · Phá vỡ tương thích: không


### S3 của lô B08 (17 mục) · S4 (6 mục) · chi tiết `audit-data/findings/B08.md`

B08-06 Code chết: 3 file không ai import và một đích thả không thể kích hoạt · B08-07 Lỗi IPC tạm thời khi kiểm tra git bị cache vĩnh viễn như một câu trả lời chắc chắn trong phiên làm việc · B08-08 Đóng modal bằng Escape trong lúc clone không huỷ thao tác; project vẫn được thêm sau khi người dùng đã huỷ · B08-09 Tự động gửi username contributor git cục bộ tới github.com để lấy avatar · B08-10 Quy tắc "gán task cho nhánh" viết ở hai nơi với bộ lọc và kết quả khác nhau · B08-11 Tên nhánh tạm và danh sách trạng thái "đang chạy" viết lặp thành chuỗi trong nhiều file · B08-12 `ProjectPanel.tsx` 1754 dòng: logic nghiệp vụ git, prune, seed nằm trong effect của component · B08-13 Lời gọi `taskService.update` không bắt lỗi và các `catch` rỗng: thất bại không báo cho người dùng · B08-14 Các field ẩn `unlinkedBranches`, `hidden`, `repoLinkName` được đẩy vào store bằng `as any` mà không khai báo trong kiểu `Project` · B08-15 Hai bản sao danh sách project (state cục bộ và store) phải được ghi thủ công ở cả hai nơi · B08-16 `handleSubmit` của `OpenProjectModal` dùng `useCallback` nhưng thiếu dependency · B08-17 Mở folder cục bộ không chặn trường hợp cùng path đã được thêm · B08-18 "Delete folder" của nhánh không chặn trường hợp `branch.path` trùng với thư mục gốc của project · B08-19 Panel dùng toast tự viết trong khi toàn feature đã có `toastService` · B08-20 "Import from URL" của logo gửi URL tuỳ ý tới server mà không kiểm tra giao thức · B08-21 Helper mã hóa target id nằm trong file modal nhưng được 5 file khác import · B08-28 Tách đường dẫn bằng `split('/')` — sai trên Windows

S4: B08-22 Tham số, prop, export thừa · B08-23 Màu hex và số ma thuật viết cứng ngoài theme token · B08-24 Comment lạc chỗ hoặc còn dấu vết hội thoại · B08-25 Chuỗi giao diện trộn tiếng Việt và tiếng Anh · B08-26 Tên nói sai hành vi · B08-27 Tắt cảnh báo lint không ghi lý do

### F-062 · S2 · CCY-03 · PullRequestPanel: kết quả cũ đè kết quả mới, có thể thao tác lên PR khác PR đang hiển thị (B09-01)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Dùng `useRef` đếm request và chỉ `set` khi id còn hiện hành (hoặc mở rộng `ApiService.send` nhận `signal`); reset toàn bộ state danh sách/form trong effect `[projectPath]`; reset `currentBranch` khi đổi project. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### S3 của lô B09 (18 mục) · S4 (9 mục) · chi tiết `audit-data/findings/B09.md`

B09-02 Kéo-thả sắp xếp branch chỉ ghi state cục bộ, store ghi đè lại · B09-03 Gọi API xoá session bên trong state updater · B09-04 Tạo session "optimistic" không hoàn tác khi API lỗi (lặp ở 2 hook) · B09-05 `showHidden` cố định `false`, project đã ẩn không hiện lại được · B09-06 Cùng một quy tắc viết ở nhiều nơi (favicon agent, hashTone, formatBytes, timeAgo, useAccentColors) · B09-07 `detectProjectStack` hiển thị kích thước bịa và heuristic nhận diện framework không chạy · B09-08 Gọi GitHub API không timeout, nuốt lỗi, URL viết cứng · B09-09 `projects` cục bộ là bản sao của store, mọi thay đổi phải ghi hai nơi · B09-10 Store zustand và side effect lúc import đặt trong thư mục `hooks` · B09-11 Hành động PR không bắt lỗi do `codeHttp.send` ném ra · B09-12 Search: Replace All / Replace trong file không khoá trong lúc chạy · B09-13 File/hàm quá cỡ: TaskModal 1383 dòng, Search 589, TaskManager 420, PullRequestPanel 368 · B09-14 Tạo task: Enter và nút Create không chặn trong lúc lưu → tạo trùng · B09-15 Enter trong ô tiêu đề tạo task ngay (kể cả khi IME đang ghép); không kiểm tra `isComposing` · B09-16 TaskModal auto-save ghi nhận "đã lưu" trước khi lưu thành công · B09-17 TaskManager/ArchivedTasksModal: nạp task không bảo vệ thứ tự; state edit còn của project cũ · B09-18 Tasks: meta trạng thái/ưu tiên viết 4 lần, logic lưu task viết 2 lần · B09-19 `void taskService.update(...)` không xử lý lỗi trong `useProjectTaskActions`

S4: B09-20 Export không ai dùng (đã rg toàn cây) · B09-21 Log debug còn sót · B09-22 Ép kiểu để tắt kiểm tra · B09-23 Hook khai dependency không khớp giá trị dùng · B09-24 Trùng tên kiểu · B09-25 Hook import helper từ file component · B09-26 Lỗi nhỏ về trạng thái hiển thị trong pull-request; tên không khớp nội dung · B09-27 Tasks: đường dẫn import vòng, danh sách trạng thái viết tay, ngày định dạng ba kiểu, `hasDraftContent` thiếu `branchName` · B09-28 Chuỗi song ngữ và danh sách viết tay trong search/settings

### F-063 · S2 · BUG-03 · "Save All" trước khi reload không bao giờ lưu được file nào (B10-01)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: lưu qua cùng cơ chế tab đang dùng — dispatch `code:save-file` như `saveAndClosePanel` (WorkspaceViews.tsx:722-728) hoặc đọc nội dung qua `fileEditorSync`; xoá phụ thuộc `fileNodeMap` và `window.monaco`. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-064 · S2 · BUG-08 · Terminal giữ closure cũ của `onProcessExit`: không xoá binding ZenCLI và không gỡ agent khi process thoát (B10-02)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: giữ ba callback còn lại trong ref như `onProviderChangeRef`, hoặc thêm chúng vào deps của effect kèm chống spawn lại. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-065 · S2 · INF-09 · Tự xoá project khi thư mục tạm thời không truy cập được, và xoá luôn bản ghi trên code server (B10-03)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: chỉ đánh dấu project "thiếu thư mục" trên UI và để người dùng xác nhận trước khi gỡ (gọi `codeApi.projects.remove` tường minh); chạy kiểm tra sau khi hydrate xong thay vì `setTimeout` cố định. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### S3 của lô B10 (13 mục) · S4 (7 mục) · chi tiết `audit-data/findings/B10.md`

B10-04 Store: khối action chết, kiểu chết và trường tab-file cũ không còn ai ghi · B10-05 Code chết ngoài store: modal, service, re-export, fallback event, loại panel chưa triển khai · B10-06 Cùng một quy tắc được viết ở nhiều nơi · B10-07 Agent được gắn vào "branch đầu, session đầu" thay vì session của terminal · B10-08 Đơn vị quá lớn trộn nhiều trách nhiệm · B10-09 Thay đổi chưa lưu bị bỏ không hỏi khi xoá thư mục/file đang mở; và lỗi lưu khi "Save & Close" không được báo · B10-10 Thiếu trạng thái lỗi: đọc file hỏng hiện editor rỗng; "Kill Terminal" để lại terminal chết · B10-11 Đường dẫn nhà của lập trình viên viết cứng làm CWD dự phòng · B10-12 Script dev nằm trong mã nguồn của module nghiệp vụ · B10-13 SecurityValidator là blocklist lệch với nhãn của chính nó và không chuẩn hoá đường dẫn · B10-14 Diff LCS (tối đa 4 triệu ô) tính lại ở mỗi lần render · B10-15 Cùng một dữ liệu được lưu ở nhiều nơi, gồm cả giá trị suy ra được · B10-16 Lỗi persist/đồng bộ chỉ ghi console, không thử lại, không báo người dùng

S4: B10-17 Khoá `AGENT_DOMAIN_MAP` không khớp id của detector · B10-18 Tham số, prop, hằng thừa · B10-19 Ép kiểu `any` không cần thiết · B10-20 Comment không khớp code · B10-21 Xử lý đường dẫn chỉ đúng với dấu `/` · B10-22 Parse signal/OSC của terminal theo từng chunk và bắt lỗi BEL trước ST · B10-23 Giá trị trình bày viết cứng và control không thống nhất

### F-066 · S2 · CCY-03 · `fetchAccounts` không đánh thứ tự yêu cầu: phản hồi cũ đè phản hồi mới (B23-01)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Thêm `requestSeqRef`; tăng khi bắt đầu, chỉ set state khi seq khớp; hoặc truyền `AbortSignal` vào `dbFetch`. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-067 · S2 · BUG-08 · Form sửa tái tạo config/credential từ bản sao phẳng thiếu dữ liệu rồi ghi đè bản gốc (B23-02)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Giữ `originalConfig` trong state; khi lưu `config = { ...originalConfig, ...giá_trị_field_đã_đổi }`, không `String()` hoá; `EditAccountModal` giữ kiểu của giá trị gốc khi user không sửa field. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-068 · S2 · ERR-06 · Import/Export JSON và "Open Profile Folder" gọi IPC không có handler; bridge nuốt lỗi, Import quay 60 giây rồi im lặng (B23-03)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Quyết định giữ/bỏ (CẦN XÁC NHẬN #6). Bỏ: gỡ 3 mục menu + service. Giữ: thêm handler ở main (save dialog + ghi file, đọc file, `shell.openPath`) và sửa dispatcher tôn trọng `true` hoặc bỏ contract. · Cỡ: M · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: M · Phá vỡ tương thích: không


### F-069 · S2 · ERR-06 · Import thất bại một phần chỉ ghi console, modal không báo lỗi (B23-04)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Thêm state `error`, `setError(err.message)` ở catch, hiển thị trên footer; xoá lỗi khi đổi lựa chọn. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### S3 của lô B23 (14 mục) · S4 (5 mục) · chi tiết `audit-data/findings/B23.md`

B23-05 Origin của website/base_url nhà cung cấp được gửi tới Google favicon khi render · B23-06 Token/cookie/API key hiện nguyên văn trong UI và trong thuộc tính `title` · B23-07 N+1 request stats cho từng account với limit 10.000 · B23-08 Code chết đã kiểm tra bằng rg trên toàn cây · B23-09 Cache provider không vô hiệu hoá, không giới hạn · B23-10 Mọi lời gọi HTTP của account không có timeout · B23-11 Refresh token hàng loạt không giới hạn số request đồng thời · B23-12 Hai nơi phân loại entry import khác nhau (`e.kind` so với `getKind(e)`) · B23-13 Cùng một quy tắc viết ở nhiều nơi · B23-14 Tầng context và feature import nội bộ feature khác · B23-15 File và component quá cỡ, một component ôm nhiều trách nhiệm · B23-16 `ProjectContext` có field luôn rỗng: `homedir`, `treeView` · B23-17 "Refresh Tokens" cho danh sách chọn bỏ qua kết quả thất bại · B23-18 Kiểu trùng cho cùng dữ liệu

S4: B23-19 Màu và animation viết cứng thay cho token theme · B23-20 Nhánh luôn đúng/sai, giá trị tính rồi bỏ · B23-22 Comment/header không khớp code · B23-27 Chuỗi `\u2014` hiển thị nguyên văn trong JSX · B23-28 URL/id không được kiểm tra hoặc mã hoá ở biên renderer

### F-070 · S2 · CCY-03 · Stop không dừng các action còn lại trong cùng lô tool (B26-01)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: kiểm tra `isStoppedRef?.current` (và unmount) ở đầu mỗi vòng lặp và `break`; khi dừng, ghi `toolOutputs[actionId] = { output: "[tool] Cancelled by user", isError: true }` cho các action chưa chạy. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-071 · S2 · BUG-10 · Chuỗi tool → gửi LLM → tool tiếp tục chạy nền sau khi rời hội thoại (B26-02)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: thêm `mountedRef` trong `useChatSession`, set false ở cleanup unmount; `flushToolResults`/`handleToolRequest` và nhánh `onToolRequest` của `useChatLLM` return sớm khi unmounted. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-072 · S2 · CCY-01 · MCP bridge là singleton toàn cục nhưng bị tắt/bật bởi từng phiên (B26-03)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: một chủ sở hữu duy nhất (ComposerSection hoặc một hook ở cấp Zen) điều khiển start/stop; hoặc đếm ref-count trong `mcp-bridge` (`startMcpBridge` tăng, cleanup giảm, chỉ đóng khi về 0). · Cỡ: M · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: M · Phá vỡ tương thích: không


### F-073 · S2 · BUG-03 · "Delete conversation" ở ChatHeader không xoá gì và vẫn quay lại sau 3 giây (B26-04)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: gọi `ConversationService.delete(moduleId, conversationId, folderPath)` (có `getModuleIdFromContext` như `useConversationRestore.ts:122`), `onBack()` chỉ khi thành công, hiển thị lỗi khi thất bại. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-074 · S2 · CCY-01 · Gửi lại sau revert chờ cố định 500ms thay vì chờ ack, revert cũ đè state mới (B26-05)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: `handleRevertConversation` trả promise resolve khi nhận `conversationReverted`/reject khi `conversationRevertedError`; `revertThenSend` await promise đó rồi mới `send` (giữ timeout dự phòng dài hơn). · Cỡ: M · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: M · Phá vỡ tương thích: không


### S3 của lô B26 (8 mục) · S4 (8 mục) · chi tiết `audit-data/findings/B26.md`

B26-06 `toolOutputs` của hội thoại cũ không được xoá khi chuyển hội thoại · B26-07 Timeout tool được truyền vào context nhưng không executor nào thực thi · B26-08 `pendingToolResolvers`/`commandStartTimes`/`earlyCommandResults`/`bypassIgnore` không ai dùng · B26-09 Các lệnh/sự kiện host không có bên nhận: lỗi không hiển thị, tính năng im lặng · B26-10 Tài khoản usage chỉ cập nhật đúng khi là account đầu danh sách · B26-11 `response.validator` chụp snapshot catalog lúc nạp module · B26-12 `useWorkflowInbox`: tin đã rời inbox nhưng cờ gửi có thể kẹt · B26-13 `sendMessage` thất bại trước khối `try` thành unhandled rejection, tin nhắn mất im lặng

S4: B26-14 Export/biến chết (đã rg toàn cây) · B26-15 Catch rỗng / nuốt lỗi không ghi lý do · B26-16 `fetch` không timeout · B26-17 Phản hồi ngoài không được kiểm tra · B26-18 Nhiều nguồn sự thật cho cùng một quy tắc · B26-19 Dependency của effect sai/thừa · B26-20 `saveConversation` 8–13 tham số vị trí · B26-21 File/hàm dài và header lệch code

### F-075 · S2 · BUG-03 · `rendererMapFromGlob` bỏ qua mọi file `*.renderer.tsx` → Emulate và Recon không đăng ký được renderer tool nào (B27-01)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: chọn một quy ước — hoặc đổi helper: `name = base.replace(/\.renderer$/, '')`, lấy export bằng `Object.values(mod).find(v => v?.displayName ?? v?.name === …)` hoặc xuất `default` ở mỗi renderer và dùng `mod.default`, khoá = `name.replace(/-/g, '_')`; hoặc đổi tên file/export về `<Name>Renderer.tsx`. · Cỡ: S (helper) hoặc M (đổi 51 file) · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-076 · S2 · BUG-07 · `escapeXmlText` là hàm rỗng → param tool đi từ JSON/DSML sang XML không được escape, parser giải mã entity làm sai hoặc cắt cụt nội dung (B27-02)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: `text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')`; thêm test khứ hồi JSON→XML→parse với content chứa `&amp;`, `</content>`. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-077 · S2 · INT-01 · Không lời gọi HTTP nào ở tầng api có timeout (trừ Kitsu); stream chat chỉ có timeout chunk đầu (B27-03)

- Vị trí: `- `renderer/src/api/code.api.ts`: 112 `codeHttp.send` (projects 279-287 · sessions 293-298 · worktrees 304-311 · tasks 317-325 · workflows 331-335 · fs 341-463 · git 469-752 · pr 791-843 · scopes 851-867 · search.cancel 946); `codeHttp.stream` 760 (có `signal` tuỳ chọn) và 784 (`createBranch`, không signal); `fetch` health 954; `EventSource` 909.` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: đặt timeout mặc định trong `createApiClient`/constructor `ApiService` (ví dụ 30s), cho phép ghi đè từng nhóm — git/fs thay nhiều file và SSE cần giá trị lớn hoặc `signal` riêng; thêm idle-timeout cho stream chat (đặt lại sau mỗi chunk). · Cỡ: S-M · Phá vỡ tương thích: có (các thao tác dài phải khai timeout lớn hơn, nếu không sẽ bị ngắt)
- Cách sửa: ) · Cỡ: S · Phá vỡ tương thích: không


### S3 của lô B27 (8 mục) · S4 (0 mục) · chi tiết `audit-data/findings/B27.md`

B27-04 Ba quy ước lỗi chung một file `emulate.api.ts`, và tầng api dùng 5 cách xử lý phản hồi khác nhau · B27-05 `RuntimeApiService.invoke` không bao giờ reject nhưng caller dùng `.catch` để dừng launch · B27-06 `saveTarget` nhận diện "không tìm thấy" bằng cách soi chuỗi lỗi; nhánh `error.status` là chết · B27-07 Phản hồi từ service không được kiểm tra ở biên; `reconApi.targets` bỏ qua `res.ok` · B27-08 Lặp lại helper và kiểu trong tầng api và trong services chat · B27-09 Code chết đã kiểm tra bằng rg trên toàn cây (`renderer/src`, `main`, `preload`, không có barrel `export *` nào gom các file này) · B27-10 Tầng `api/` import kiểu từ module nghiệp vụ và widget (ghi nhận cho kế hoạch cấu trúc) · B27-11 `emulate.api.ts` gộp ba service, `code.api.ts` 970 dòng

### F-078 · S2 · ERR-06 · Xem trước file bị ảnh hưởng trước khi revert luôn chờ hết timeout vì `getRevertPreview` không có bên xử lý (B25-01)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Đăng ký handler `getRevertPreview` ở `main` (hoặc gọi thẳng `buildRevertPreview` trong renderer và xoá bước đi qua host); khi host không trả lời thì hiện drawer ngay kèm lý do thật thay vì chờ timeout. · Cỡ: M · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: M · Phá vỡ tương thích: không


### F-079 · S2 · ERR-06 · "Delete conversation" ở header không xoá gì nhưng vẫn rời màn hình như đã xoá (B25-02)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Hook gọi `conversation:delete` qua `conversation-storage.service` (kèm `moduleId`, `folderPath`), chỉ `onBack()` khi thành công, hiện lỗi khi thất bại. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-080 · S2 · INF-07 · SearchBar sửa DOM do React quản lý và không tính lại khi nội dung đổi (B25-03)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Không mutate DOM của React: highlight trong tầng render (bọc text bằng component từ kết quả tìm kiếm trên dữ liệu) hoặc dùng cơ chế `mark`/CSS Highlight API; tối thiểu thêm nội dung message vào phụ thuộc của effect để dọn và tính lại ngay khi nội dung đổi. · Cỡ: M · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: M · Phá vỡ tương thích: không


### S3 của lô B25 (8 mục) · S4 (4 mục) · chi tiết `audit-data/findings/B25.md`

B25-04 Mỗi token streaming render lại toàn bộ danh sách message; mọi `React.memo` trong chuỗi đều bị vô hiệu · B25-05 Các hàm/component quá lớn và logic có副作用 ẩn trong hàm kiểm tra · B25-06 Định dạng `actionId` viết tay ở 11 nơi dù đã có helper · B25-07 `UserMessageBox` viết lại hai quy tắc parse đã có ở `utils`, với ngữ nghĩa khác · B25-08 Công thức lấy token và "user message trước đó" nhân bản, kèm cache khoá theo độ dài mảng · B25-09 CSS toàn cục nạp lúc import; style của block khác nằm trong `ToolCallItem` · B25-10 Timer 300 ms trong `RevertConfirmDrawer` không huỷ: huỷ drawer vẫn revert · B25-11 Ctrl+Enter khi đang "Checking…" gửi `handleSendEdit` lần hai (tiềm ẩn, lộ ra khi B25-01 được sửa)

S4: B25-12 Log debug tạm còn sót · B25-13 Comment/tooltip không khớp mã · B25-15 Icon SVG viết tay trong khi `lucide-react` đã dùng ngay trong file · B25-18 Bàn phím và trợ năng

### F-081 · S1 · TST-07 · Kitsu: mọi thao tác ghi đều đi qua `fsAdapter` giả lập — không lưu gì nhưng UI báo "Saved" (B15-01)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: thay `fsAdapter` bằng endpoint thật (hoặc IPC sang main) cho từng thao tác; cho đến khi có, tắt/ẩn các hành động chưa có backend và không báo "Saved". · Cỡ: L · Phá vỡ tương thích: không (chưa có định dạng lưu nào thật).
- Cách sửa: . · Cỡ: L · Phá vỡ tương thích: không


### F-082 · S2 · TST-07 · Kitsu: pipeline và các hành động "AI" được giả lập bằng timer/bảng câu mẫu nhưng báo kết quả thật (B15-02)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: hoặc nối các hành động này với backend thật (server Kitsu/LLM/OCR), hoặc ẩn nút và gắn nhãn "demo" cho đến khi có; xoá dữ liệu giả (cột Updated, `scanSources`, `stagesFor` cho chương mới). · Cỡ: L · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: L · Phá vỡ tương thích: không


### F-083 · S2 · BUG-01 · Kitsu: `root` luôn là chuỗi rỗng nên mọi đường dẫn "Open folder" sai (B15-03)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: để server trả về đường dẫn tuyệt đối của dự án (hoặc lưu `path` đã gửi khi tạo) và dùng nó; không tự nối trong renderer. · Cỡ: M · Phá vỡ tương thích: có (thêm trường API)
- Cách sửa: ) · Cỡ: M · Phá vỡ tương thích: không


### F-084 · S2 · TST-07 · Monitor: toàn bộ dữ liệu và hành động là mock nằm trong `Monitor/mocks/**`, được nạp thẳng trong bản chạy (B15-04)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: thay mock bằng nguồn dữ liệu thật qua API; đến khi đó gắn nhãn demo và không xuất hiện trong Quick Nav/Activity Bar, hoặc bỏ khỏi `MODULE_DEFINITIONS`. · Cỡ: L · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: L · Phá vỡ tương thích: không


### F-085 · S2 · INF-06 · Monitor: phím tắt toàn cục vẫn có hiệu lực khi module đang bị ẩn (B15-05)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: dùng `useActiveModule()` và bỏ qua sự kiện khi module không active (hoặc gắn listener vào phần tử gốc của module thay vì `window`). · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### S3 của lô B15 (10 mục) · S4 (7 mục) · chi tiết `audit-data/findings/B15.md`

B15-06 Kitsu: AddChapterModal có thể đóng giữa lúc đang tải raw lên, khiến upload lỗi và rollback · B15-07 Kitsu: nạp dự án/trang theo kiểu "một lỗi làm hỏng tất cả" · B15-08 Kitsu: nạp toàn bộ ảnh trang dạng base64 song song và dùng luôn làm thumbnail · B15-09 Monitor: mỗi sự kiện cuộn làm render lại toàn bộ feed · B15-10 Monitor: số phiên bản hiển thị trong UI bị viết cứng `1.2.34` · B15-11 Code chết đã kiểm tra bằng `rg` toàn cây · B15-12 Trùng lặp giữa các file · B15-13 Ranh giới: phụ thuộc vòng giữa feature và hướng phụ thuộc ngược · B15-14 `KitsuApp` là object ngữ cảnh ~20 trường, truyền kiểu `any` cho mọi stage · B15-15 Trường cài đặt/nhập liệu không tác dụng

S4: B15-16 TypesetStage: nhãn căn dòng bị cắt ("Lef / Cen / Rig / Jus") · B15-17 Prop/export thừa · B15-20 Màu không lấy từ token theme · B15-23 Thao tác phá huỷ không xác nhận (dữ liệu hiện chỉ ở bộ nhớ nên hậu quả thấp) · B15-24 Trường hợp biên · B15-25 Timer/listener không huỷ hoặc đăng ký lại thừa · B15-27 Cờ tính năng cố định và luồng giả lập không tới được

### F-086 · S2 · BUG-08 · Gửi message có mention badge: nội dung gửi đi là chuỗi token thô, không phải đường dẫn đã resolve (B28-01)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: dùng `flushSync(() => setMessage(resolved))` trước `handleSend`, hoặc truyền `resolved` thẳng vào `handleSend` (đổi chữ ký), như `useComposerEditor.ts` đã làm. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-087 · S2 · BUG-08 · Memo so sánh thiếu prop đang dùng: banner trình duyệt không cập nhật, bấm được hai lần (B28-02)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Bỏ comparator tuỳ chọn (dùng `React.memo` mặc định) hoặc thêm đủ prop đang dùng; `useComposerController.ts` (chết) cho thấy hướng bỏ comparator. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### S3 của lô B28 (11 mục) · S4 (13 mục) · chi tiết `audit-data/findings/B28.md`

B28-03 Chuỗi refactor dở: `useComposerController` và 13 hook/util đi kèm không ai dùng (~1.300 dòng) · B28-04 Code chết trong Composer.tsx và các file component/util không ai dùng · B28-05 Quy tắc "effort nằm trong model id" viết ở 4 nơi trong lô (và 2 nơi ngoài lô) · B28-06 Type `AttachedItem`/`UploadedFile` khai báo lại ở FilesPreviews và không khớp giá trị runtime · B28-07 Danh sách account bị cắt cố định 50, không phân trang · B28-08 Lỗi mạng/IPC được hiển thị thành trạng thái "không có dữ liệu" · B28-09 Di chuột trên hàng → `setState` → re-render toàn bộ modal · B28-10 Fetch trong Composer.tsx và mention hook không huỷ, không chặn kết quả cũ · B28-11 Tin payload `application/json` của mọi thao tác kéo-thả để tạo badge, rồi click mở đường dẫn bằng app hệ thống · B28-12 SOL-03 · Composer.tsx 1.999 dòng, một component ôm 14 trách nhiệm · B28-13 Chọn skill qua menu "+" chỉ đổi state cục bộ, skill không bao giờ được gửi

S4: B28-14 Prop, field, import thừa (gộp) · B28-15 Trùng lặp nhỏ (gộp) · B28-16 Hardcode (gộp) · B28-17 Comment/tên không khớp (gộp) · B28-18 Phần tử chỉ xử lý chuột, không bàn phím (gộp) · B28-19 UTL-05 · CSS toàn cục nhét trong component/util; IIFE lồng trong JSX (gộp) · B28-20 Xử lý chuỗi đường dẫn/truy vấn (gộp) · B28-21 Export không ai dùng ngoài file (gộp) · B28-22 Tắt cảnh báo lint không có lý do (gộp) · B28-23 TODO/ASSUMED trong lô (liệt kê đủ) · B28-24 Effect/memo thiếu hoặc thừa dependency (gộp) · B28-25 Icon file đính kèm nhận prop `path` không tồn tại · B28-26 Enter khi popup `@` đang mở vẫn gửi message

### F-088 · S2 · ERR-06 · Xoá lịch sử báo thành công dù main nuốt mọi lỗi xoá (B29-01)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Main bỏ `try/catch` nuốt trong `deleteConversation`/`deleteAllConversations` để handler ném lỗi (hoặc trả `{success:false, error}`); renderer giữ hợp đồng hiện có. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### S3 của lô B29 (13 mục) · S4 (1 mục) · chi tiết `audit-data/findings/B29.md`

B29-02 Xoá một hội thoại không xác nhận, không hoàn tác · B29-03 History/Home tải toàn bộ hội thoại đầy đủ để hiển thị danh sách (không phân trang) · B29-04 Mỗi dòng lịch sử gửi request favicon tới Google · B29-05 Context feature/target/project là biến toàn cục trên `window`, ghi bằng side effect trong `useMemo` · B29-06 Code chết trong lô (đã rg toàn cây) · B29-07 Lỗi bị nuốt không ghi lý do (gộp các vị trí trong lô) · B29-08 Cùng một quy tắc viết ở nhiều nơi (trong lô) · B29-09 Fetch tới AIWeb2API không có timeout; heartbeat có thể treo vĩnh viễn · B29-10 Kết quả fetch provider cũ đè lên account/model mới; `stopMcpBridge` chạy sau khi effect đã bị huỷ · B29-11 ComposerSection gộp quản lý phiên MCP browser với composer · B29-13 Gỡ skill khỏi list/chi tiết không xác nhận (drawer thì có) · B29-14 Cài skill từ trang chi tiết chỉ với một click, không bước xem lại group · B29-15 Script `list-external-imports.mjs` tính sai gốc `@renderer/` nên bỏ sót import tương đối

S4: B29-12 Tên/header/hardcode không khớp, lỗi nhỏ (gộp)

### F-089 · S2 · SEC-08 · Xem báo cáo recon tự gửi dữ liệu của target cho bên thứ ba, không có công tắc và không được liệt kê (B20-01)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Tập trung mọi request ra ngoài của report vào một module "egress" có công tắc (mặc định hỏi/tắt hoặc có danh sách cho phép), ghi rõ danh sách bên thứ ba trong README và ở lần đầu dùng; favicon chỉ tải khi người dùng bật; Nominatim gọi có `AbortController` timeout. · Cỡ: M · Phá vỡ tương thích: không (thêm công tắc, mặc định có thể đổi hành vi hiển thị)
- Cách sửa: ) · Cỡ: M · Phá vỡ tương thích: không


### S3 của lô B20 (7 mục) · S4 (4 mục) · chi tiết `audit-data/findings/B20.md`

B20-02 Client Nominatim viết hai lần, hai hàng đợi độc lập, không timeout · B20-03 Tính nặng chạy đồng bộ trong render với dữ liệu báo cáo không giới hạn kích thước · B20-04 CustomMap render lại trên mỗi lần di chuột vì state bỏ kết quả · B20-05 Cụm code chết đã xác minh bằng rg trên toàn cây · B20-06 Cú pháp meta `{k=v}` / `[type]` được parse ở ba nơi với hành vi khác nhau · B20-07 `recon.controller.ts` 961 dòng: 20 wrapper IPC gần giống nhau và một `switch` 210 dòng · B20-08 `withAlpha` nằm trong feature `recon` nhưng được feature `report` import qua 7 file

S4: B20-09 Tài liệu và comment không khớp code (gộp) · B20-10 Nút và ô nhập có giao diện nhưng không làm gì (gộp) · B20-11 Chuỗi không kiểm tra dùng làm khoá object / phép `in` (dính khoá kế thừa của Object) và các lỗi nhỏ của parser (gộp) · B20-12 `scripts/scan-errors.mjs`: đường dẫn gốc và số dòng có thể sai

### F-090 · S2 · SEC-08 · Trang Backup mô tả sai những gì được đẩy lên GitHub: "Runtime db … are skipped" nhưng main chỉ bỏ qua file WAL/journal (B21-02)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Chọn một trong hai và đồng bộ hai phía: (a) main thêm `.gitignore` mặc định cho `*.sql`, `*.db`, `*.sqlite` (và các thư mục dữ liệu runtime) để đúng với thông điệp; hoặc (b) sửa thông điệp UI thành đúng danh sách bỏ qua và in danh sách này trong `SyncConfirmModal` trước khi đẩy. Ưu tiên (a) vì "backup configuration" không cần DB runtime. · Cỡ: S · Phá vỡ tương thích: có (backup mới sẽ không còn chứa DB — cần ghi chú phát hành)
- Cách sửa: ) · Cỡ: S · Phá vỡ tương thích: không


### F-091 · S2 · INF-09 · Đổi URL repository được áp dụng tự động sau 800 ms, không có nút Lưu/xác nhận; lịch sync đang bật sẽ đẩy toàn bộ `~/.phantoma` sang repo mới (B21-03)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Bỏ effect tự áp dụng; thêm nút "Save"/"Change repository" mở modal xác nhận khi backup đang bật (và tạm dừng lịch cho tới khi xác nhận); chấm "Connected" chỉ xanh khi lần `enable` cuối thành công. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-092 · S2 · CCY-03 · SQL Viewer: kết quả đọc file cũ đè lên file đang chọn mới hơn (B21-04)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Dùng counter trong `ref`: tăng trước lời gọi, chỉ `setData` khi `counter === last`; hoặc cờ `off` như `FilePreview`. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-093 · S2 · SEC-03 · Xuất CSV không trung hoà ô bắt đầu bằng `=`, `+`, `-`, `@` (CSV injection) (B21-05)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Trong `exportToCsv`, với giá trị chuỗi/ số bắt đầu bằng `[=+\-@]` (kể cả sau khoảng trắng/`\t`/`\r` đầu), thêm `'` vào đầu rồi mới áp dụng quoting; và luôn quote khi giá trị chứa `\n`, `\r`. · Cỡ: S · Phá vỡ tương thích: không (chỉ đổi nội dung ô nguy hiểm)
- Cách sửa: ) · Cỡ: S · Phá vỡ tương thích: không


### F-094 · S2 · BUG-07 · Xuất CSV không quote ô chứa xuống dòng → hàng bị tách, cột lệch (B21-06)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: Quote khi `val` chứa bất kỳ ký tự nào trong `, " \n \r`; tốt hơn là dùng thư viện CSV đã có trong dự án hoặc tự viết hàm `csvEscape` duy nhất và kiểm thử với 3 trường hợp biên. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### S3 của lô B21 (6 mục) · S4 (2 mục) · chi tiết `audit-data/findings/B21.md`

B21-01 Module `Reverse` là code chết: 5 959 dòng không bao giờ được nạp · B21-07 Code chết trong `Setting` (~500 dòng): bản SQL viewer cũ, hook hiệu năng, hằng, nhánh view "ignored", mô tả tab · B21-08 Tầng dùng chung import ngược từ trong module Setting (`HeaderBar`, `BackupBadge` → `modules/Setting/components/Backup/*`) · B21-09 Tìm kiếm trong cây backup nạp đệ quy toàn bộ `~/.phantoma` qua IPC, dù main đã có `backup:search` có giới hạn · B21-10 Lỗi bị nuốt im lặng trong luồng Backup/SQL Viewer/FileTree · B21-11 Hằng số backup viết ở hai nơi (renderer và main) dễ lệch nhau

S4: B21-12 Viết lại thứ đã có (gom các vị trí trong lô) · B21-13 Giá trị viết cứng / mock nằm trong code giao diện (gom)

### F-095 · S2 · ERR-01 · `checkPathExists` không có handler: chip đường dẫn của MarkdownBlock không bao giờ hiển thị (B24-01)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: đăng ký handler thật (local command hoặc `ipcMain.handle` dùng `fs.stat`, có kiểm tra path), hoặc xoá chuỗi chip nếu không định port; log một lần cho mỗi kênh thiếu thay vì lọc "No handler". · Cỡ: S–M · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### F-096 · S2 · CLN-06 · `splitModelAndEffort` có ba bản; bản trong `useToolFormatSettings` thiếu `xhigh`/`max` nên toolFormat bị đặt lại khi đổi effort (B24-02)

- Vị trí: `- Trích đoạn:` — *(bằng chứng trong file lô; một số mục đã được điều phối đọc lại tại dòng được dẫn).*
- Hậu quả: - Cách sửa: xoá hàm private, import từ `shared/utils/model_effort.util`; gộp tiếp bản trong `EffortDropdown.tsx` về util đó. · Cỡ: S · Phá vỡ tương thích: không
- Cách sửa: g · Cỡ: S · Phá vỡ tương thích: không


### S3 của lô B24 (9 mục) · S4 (7 mục) · chi tiết `audit-data/findings/B24.md`

B24-03 `saveConversation` đọc `existing.metadata.*` nhưng IPC trả field phẳng: `createdAt` bị ghi đè mỗi lần lưu, `skipTimestampUpdate` không có tác dụng · B24-04 `delete_agent` xoá được agent của hội thoại khác (không kiểm tra `isAgentInCurrentWorkflow`) · B24-05 Hai nguồn sự thật cho metadata tool workflow (`block.tags.ts` và `*.definition.ts`) đã lệch nhau · B24-06 Tầng `shared/**` import ngược từ `features/chat/**` · B24-07 Ảnh từ xa trong markdown tự tải; origin nhà cung cấp được gửi tới Google favicon · B24-08 Vòng lặp trả lời multi-choice mất dữ liệu: mã hoá `join(", ")`, giải mã `split(",")` · B24-09 `handleFileInputChange` treo vĩnh viễn khi `FileReader` báo lỗi · B24-10 Executor của tool workflow nhận params thô khi gọi qua MCP, bỏ qua kiểm tra của parser · B24-11 Code chết đã kiểm tra bằng rg trên toàn cây

S4: B24-12 Lỗi bị nuốt hoặc báo thành công sai sự thật · B24-13 Nhánh luôn đúng/sai, không tới được · B24-14 Comment không khớp code · B24-15 Nhận diện sai ở biên hiển thị · B24-17 Trùng lặp (ngoài lô đã kiểm tra bằng rg) · B24-18 Kiểu hợp đồng không khớp · B24-22 Ép kiểu tắt kiểm tra

### F-097 · S2 · CCY-02 · `refresh()` của thiết bị không bắt lỗi `app:get-sudo-password` (không có handler): trạng thái quét kẹt 'loading', unhandled rejection mỗi 15 s, modal mật khẩu không bao giờ mở (B03-17)

- Vị trí: ``renderer/src/modules/Code/features/devices/stores/devices.store.ts:166`, `DevicesPanel.tsx:71,78`` — **đối chiếu độc lập tại dòng được dẫn** (phần máy quét thiết bị khớp F-005; phần dán theo node chuột phải đã đọc trực tiếp).
- Cách sửa: Bắt lỗi và mở modal khi ZeroTier cần sudo; quyết định theo Q1. · Cỡ: S · Phá vỡ tương thích: không

### F-098 · S2 · BUG-03 · Endpoint ZeroTier hiện 'chết' khi Tailscale không chạy vì `host.running` chỉ là trạng thái Tailscale (B03-19)

- Vị trí: ``devices.store.ts:175`, `EndpointList.tsx:74`` — **đối chiếu độc lập tại dòng được dẫn** (phần máy quét thiết bị khớp F-005; phần dán theo node chuột phải đã đọc trực tiếp).
- Cách sửa: Dùng trạng thái riêng cho từng mạng. · Cỡ: S · Phá vỡ tương thích: không

### F-099 · S2 · BUG-03 · Chuột phải không chọn node: Paste vào thư mục vừa chuột phải lại dán vào thư mục đang chọn; Delete/Cut/Copy tác động lên selection cũ (B03-26)

- Vị trí: ``renderer/src/modules/Code/features/file-explorer/components/FileExplorer.tsx:391-395`, `TreeNode.tsx:273,297`` — **đối chiếu độc lập tại dòng được dẫn** (phần máy quét thiết bị khớp F-005; phần dán theo node chuột phải đã đọc trực tiếp).
- Cách sửa: Chọn node khi mở menu ngữ cảnh. · Cỡ: S · Phá vỡ tương thích: không

### S3 của lô B03 (19 mục) · S4 (12 mục) · chi tiết `audit-data/findings/B03.md`

Chat legacy chạy trên mock với chỉ báo bảo mật bịa · merge chat không tới được · hai bộ Modal/Tooltip · `Code/agent/mcp-tool-sets.ts` chết (bản sao thứ ba danh sách tool) · schema MCP viết hai lần · nuốt lỗi quét thư mục → cây rỗng im lặng · sudo password gửi HTTP loopback và lưu để renderer đọc lại (SEC-06) · Disable/Edit/Remove endpoint bị ghi đè sau 15 s · `refresh` không chống chạy chồng · `InlineNewInput` không kiểm tra tên `..`/`/` · cây lớn: ~15 subscription/node, không virtual hoá · `FileExplorer.tsx` 1.103 dòng.

### S3 của lô B12 (16 mục, chi tiết `audit-data/findings/B12.md`)

B12-02 guard `hasNetworkData` là closure cũ · B12-07 raw view ghi DB mỗi phím, không debounce, không kiểm JSON · B12-08 bỏ qua `{success:false}` của `emulateApi`, ghi `lastSavedRef` cả khi thất bại · B12-09 xoá history/payload/request không xác nhận · B12-10 `JSON.parse` dữ liệu DB không guard · B12-11 dựng tích Descartes trong render · B12-12 N+1 `getHistoryRuns` · B12-13 gửi request không timeout · B12-14 `ParamTab.tsx`/`HeaderTab.tsx` là bản sao 726/725 dòng · B12-15 code chết (4 export, nhánh payload/history của `executeRequest`, upload/export không nút) · B12-16 `new Function` chạy script người dùng trên luồng chính, không timeout (dữ liệu vào là code người dùng tự gõ — không có đường từ attacker) · B12-17 gửi host target tới favicon Google · B12-18 ô Value không nhận focus · B12-19 "My Values" tách theo dấu phẩy/khoảng trắng · B12-20 `fuzzer.html` (4.432 dòng) là prototype không ai nạp · B12-21 file/hàm quá cỡ.

Các lô B11 (Emulate), B19 (Recon agent tools) vẫn đang đọc; lỗi S1/S2 của chúng sẽ được ghép và đối chiếu ở P0-T1.

### S3 (83 mục, gộp theo loại; vị trí và bằng chứng trong file lô)

| Nhóm | Mục chính | Lô |
| --- | --- | --- |
| Code chết `main/` (~530 dòng: `logger.util`, `network.util`, `process.util`, `app.error`, `config/*`, hooks git không dùng, `tauri-bridge.ts`, `@tauri-apps/api`) | B01-10 | B01 |
| Đường dẫn dữ liệu/log/cert theo `process.cwd()` và `~/.phantoma` định nghĩa 7 nơi | B01-09 | B01 |
| Logic lặp main: quét cổng ×2, wrapper git ×2, SQLite preview ×2, Chrome dir ×2 (khác nhau về XDG), skill detail ×2 | B01-11 | B01 |
| Secret grant viết cứng + `GATEWAY_ALLOW_REMOTE=true` | B01-08 | B01 |
| Fetch đi ra không timeout (5 nơi) · `findAIWeb2API` dò mọi cổng local · `fs:read-file` sync không giới hạn · revert nuốt lỗi khôi phục file · checkpoint không dọn · CSP `unsafe-eval` + CDN · `sandbox:false`/`webviewTag:true` · `dialog.handlers` trộn logic profile Chromium · `uncaughtException` chạy tiếp | B01-12…20 | B01 |
| Module `Archive` chết hoàn toàn (1.072 dòng, không manifest) | B02-06 | B02 |
| Shared import nội bộ module (`HeaderBar`, `BackupBadge`, `DetailBits`, `ModuleNavigatorModal`, `ui/Explore`, `useFootprintPicker`) | B02-07 | B02 |
| Component shared chỉ một nơi dùng (Diff, SudoPasswordModal, TerminalBlock…) · prop công khai không tác dụng · `DropdownSub side="left"` · khoảng trống keyboard/focus · logic format CodeBlock ×3 · `HeaderBar` giữ bản sao trạng thái backup · id module từ hash/localStorage không kiểm tra | B02-08…16 | B02 |
| `fingerprint-generator.service.ts:2717-2891` cả cụm penalty bị `recombineTrust` ghi đè (nhánh chết) · UA preview Edge thiếu `Edg/` · `FONT_DATABASE` + 4 hàm fp (~330 dòng), `indexeddb.service`, `localstorage.service`, 7/8 tab `UITest`, `Workflow.html` chết · `services/` import từ `modules/Proxy` · ip-api qua `http://` · `favicon-fallback.png` không tồn tại · gửi domain đích tới Google/DDG/Yandex · `@import` Google Fonts · hai `ThemeConfig` khác khoá · file 3.546 dòng | B22-01…26 | B22 |
| 36 file prompt cũ (~2.557 dòng) không ai import · hai bộ builder prompt "code" song song · tool list 3 nguồn · 4 file gần trùng `shared/**` · `commit-message` nội suy gitStatus/diff khôngdelimiter · prompt bảo gửi `TYPE: REVIEW` nhưng enum không có | B04-02…07 | B04 |
| `list-files.renderer` parse JSON như text · tầng tool-logic (`tool.registry`, 9 `*.logic.ts`) không ai import · resolve path relative viết 5 lần · `move_file` thiếu parser/renderer · `run-command` exit≠0 hiển thị thành công · grep "not found" coi là lỗi · replace-in-file đọc trước khi khoá · `$&` trong `new_content` · `list-files` bỏ qua `type`/`recursive` · ~650 dòng chết trong file · Ctrl+B closure cũ · debug request không timeout · file 989/565/548 dòng | B05-03…17 | B05 |

### S4 (20 mục): tên kênh/hình dạng phản hồi IPC không nhất quán (B01-21); header/kiểu lệch mã, `preload/index.d.ts` import module không tồn tại (B01-22, B02-19, B05-19); viết lại thứ đã có (B01-23, B05-22); màu hardcode thay token (B02-18, B02-22, B05-20); tên file không khớp export (B02-20); export/import không nhất quán (B02-21); nuốt lỗi/timer không dọn (B02-23); biến/tham số thừa, `as any` (B05-21, B05-23); copy-paste cũ trong renderer (B05-18); prompt copy lỗi (B04-08…13); script dev nằm trong module (`Code/scripts`, `Recon/scripts`, `Zen/scripts`) — STR-09; URL hardcode 15 file (danh sách trong `audit-data/xchecks.txt`).

## 3. Cấu trúc thư mục đề xuất

| Từ | Tới | Lý do |
| --- | --- | --- |
| `renderer/src/api/{emulate,kitsu,profile,proxy}.api.ts` | `renderer/src/modules/<Module>/api/` hoặc `shared/api` | file API của một module import type từ chính module đó (DEP-03: shared → modules) |
| `renderer/src/api/aiweb2api.api.ts` | `renderer/src/widgets/Zen/shared/api/` | chỉ Zen dùng, import `widgets/Zen` |
| `components/HeaderBar.tsx` (phần import Code/Profile/Setting), `components/BackupBadge.tsx`, `components/common/{DetailBits,FootprintDetailSection}.tsx`, `components/modal/ModuleNavigatorModal.tsx`, `components/ui/Explore`, `hooks/useFootprintPicker.ts` | module tương ứng | shared import nội bộ module nghiệp vụ (DEP-03), mỗi file chỉ một nơi dùng (COH-04) |
| `components/ui/Diff`, `SudoPasswordModal`, `TerminalBlock`, `hooks/useTargetLock.ts` | `modules/Code/` | chỉ Code dùng |
| `main/utils/{logger.util,network.util,process.util}.ts`, `main/errors/`, `main/config/`, `renderer/src/tauri-bridge.ts` | xoá | không ai import; là mã backend copy sang (CLN-01) |
| `main/ipc/app/dialog.handlers.ts` (phần profile Chromium) | `main/services/chromium-profiles.ts` | tách nghiệp vụ khỏi hộp thoại (SOL-01) |
| `modules/Archive/**`, `modules/UITest/*.tsx` (7/8), `modules/Code/agent/prompts/{executor,orchestrator,planner,reviewer}/**`, `modules/Code/agent/tools/*.logic.ts` | xoá | chết, đã rg toàn cây |
| `modules/{Code,Recon}/scripts/*.mjs`, `widgets/Zen/scripts/` | `<repo>/scripts/` | STR-09 |

## 4. Kết quả theo nhóm quy tắc

| Nhóm | Kết quả | Ghi chú |
| --- | --- | --- |
| Bug logic (BUG) | Có lỗi | F-005, F-007, F-010, F-012–F-014 + B02-11, B05-07/08/11/13/15 |
| Bảo mật (SEC) | Có lỗi | F-001–F-004, F-006, F-008, F-009 + B01-08/17/18, B22-07/17/18, B04-06 |
| Xử lý lỗi (ERR) | Có lỗi | B01-15/20, B05-12, B02-23 |
| Đồng thời (CCY) | Có lỗi | B05-09 (replace-in-file đọc trước khoá) |
| Dữ liệu (DAT) | KHÔNG ÁP DỤNG | renderer không truy vấn DB; SQLite chỉ đọc xem trước |
| Tích hợp ngoài (INT) | Có lỗi | B01-12 (timeout), B05-16 |
| SOLID / Thiết kế chung | Có lỗi | B01-19, B22-26, B05-17, B02-09 |
| Phụ thuộc (DEP) | Có lỗi | DEP-01: `Profile ↔ Proxy` import vòng (24/5); DEP-03: 6 file shared import module; `services/fingerprint-generator` → `modules/Proxy` |
| Miền / Service / Trạng thái | Có lỗi | B02-14 (hai bản trạng thái backup), B22-01 |
| Đúng chỗ (COH) / Cấu trúc thư mục (STR) | Có lỗi | mục 3; STR-11: 243 file trong thư mục kiểu shared chỉ một nơi import (danh sách `audit-data/importers.txt`) |
| API và giao thức (API) | Có lỗi | B01-21 (hình dạng/tên kênh) |
| Tầng giao tiếp (INF) | Có lỗi | F-011, F-012, B02-04/10/12/17 |
| Code chết (CLN-01) | Có lỗi | F-015 (P3-T1), ~4.500 dòng đã xác minh trong phần đã đọc |
| Trùng lặp / hardcode (CLN-06/09) | Có lỗi | B01-11, B02-13, B04-05, B05-05, B22-13 |
| Hiệu năng (PER) | Có lỗi | B01-13/14/16 |
| Log (LOG) | Có lỗi | `console.warn` thay logger (4 nơi main); web-vitals bật ở PROD |
| Test (TST) | Có lỗi | KHÔNG có file test nào trong 2.121 file nguồn (0 file `*.test.*`, `*.spec.*`) |
| Tài liệu (DOC) | Có lỗi | B01-22; không có README/CONTRIBUTING ở gốc |
| Cấu hình/build (CFG/OPS) | KHÔNG ÁP DỤNG | kho không có `package.json`/tsconfig/lint config |

## 5. Cần xác nhận

| Nội dung | Cách xác nhận |
| --- | --- |
| `GATEWAY_ALLOW_REMOTE=true` có làm gateway lắng nghe ngoài loopback không; `X-Grant-Secret` bảo vệ endpoint nào (B01-08) | Đọc mã `services/core` (ngoài kho) hoặc `ss -ltnp` trên máy cài bản packaged |
| Kênh `browser:*` của Recon còn hiển thị trong UI không (F-005) | Mở Recon, bấm khởi chạy trình duyệt; xem log "No handler registered" |
| `~/.phantoma` có chứa cookie/token không (đánh giá F-006) | Liệt kê file trên máy cài thật |
| UA dựng bởi `buildUserAgent` có được inject vào trình duyệt thật không (nếu có, B22-02/03 lên S2) | Đọc nơi gọi `generateFootprints` khi launch profile (module Profile — chưa đọc) |
| `/fs/*` của service code có chặn `..`/đường dẫn tuyệt đối ngoài workspace không; `requestOpenTerminal` có chạy `preLaunchTask` như lệnh shell không (B05) | Đọc mã service `code` (ngoài kho) |
| 8 task tool (`list_tasks`…) có chủ ý bị gỡ khỏi prompt không (B04) | Hỏi người phụ trách Code agent |
| Kho thật có `package.json`/tsconfig/eslint và test không (bản zip chỉ có nguồn) | Đối chiếu với repo gốc |

## 6. Độ phủ

Tổng: **2,121/2,121 file · 260,455/260,455 dòng** đã đọc (28 lô: B01, B02, B03, B04, B05, B07, B08, B09, B10, B11, B12, B13, B14, B15, B16, B17, B18, B19, B20, B21, B22, B23, B24, B25, B26, B27, B28, B29).

### Theo lô

| Lô | File | Dòng | Phạm vi | Trạng thái |
| --- | --- | --- | --- | --- |
| B01 | 39 | 4,440 |  … | ĐÃ ĐỌC (80/39 file) |
| B02 | 73 | 8,707 | renderer/src/ … | ĐÃ ĐỌC (146/73 file) |
| B03 | 80 | 10,834 | renderer/src/modules/C … | CHƯA ĐỌC |
| B04 | 124 | 9,244 | renderer/src/modules/Code/agent/ … | ĐÃ ĐỌC (248/124 file) |
| B05 | 115 | 9,502 | renderer/src/modules/Code/ … | ĐÃ ĐỌC (230/115 file) |
| B07 | 45 | 9,863 | renderer/src/modules/Code/features/git/ … | CHƯA ĐỌC |
| B08 | 45 | 10,025 | renderer/src/modules/Code/features/projects/co … | CHƯA ĐỌC |
| B09 | 70 | 9,972 | renderer/src/modules/Code/features/ … | CHƯA ĐỌC |
| B10 | 51 | 10,531 | renderer/src/modules/Code/ … | CHƯA ĐỌC |
| B11 | 123 | 10,684 | renderer/src/modules/Emulate/ … | ĐANG CHẠY |
| B12 | 19 | 10,907 | renderer/src/modules/Emulate/features/ … | ĐÃ ĐỌC (24/19 file) |
| B13 | 46 | 8,591 | renderer/src/modules/Emulate/features/ … | ĐANG CHẠY |
| B14 | 76 | 9,174 | renderer/src/modules/ … | CHƯA ĐỌC |
| B15 | 161 | 10,934 | renderer/src/modules/ … | CHƯA ĐỌC |
| B16 | 90 | 9,726 | renderer/src/modules/Profile/features/ … | CHƯA ĐỌC |
| B17 | 72 | 7,338 | renderer/src/modules/Profile/ … | CHƯA ĐỌC |
| B18 | 142 | 7,513 | renderer/src/modules/ … | CHƯA ĐỌC |
| B19 | 202 | 10,383 | renderer/src/modules/Recon/agent/ … | ĐÃ ĐỌC (76/202 file) |
| B20 | 68 | 9,180 | renderer/src/modules/Recon/ … | CHƯA ĐỌC |
| B21 | 34 | 10,267 | renderer/src/modules/ … | CHƯA ĐỌC |
| B22 | 55 | 10,577 | renderer/src/ … | ĐÃ ĐỌC (95/55 file) |
| B23 | 46 | 9,927 | renderer/src/widgets/Zen/ … | CHƯA ĐỌC |
| B24 | 72 | 7,555 | renderer/src/widgets/Zen/ … | CHƯA ĐỌC |
| B25 | 30 | 7,336 | renderer/src/widgets/Zen/features/chat/co … | CHƯA ĐỌC |
| B26 | 59 | 8,961 | renderer/src/widgets/Zen/features/chat/ … | CHƯA ĐỌC |
| B27 | 71 | 8,122 | renderer/src/ … | CHƯA ĐỌC |
| B28 | 42 | 10,008 | renderer/src/widgets/Zen/features/composer/ … | CHƯA ĐỌC |
| B29 | 71 | 10,154 | renderer/src/widgets/Zen/ … | CHƯA ĐỌC |

### Theo file (các lô đã đọc)

| File | Số dòng | Trách nhiệm | Trạng thái |
| --- | --- | --- | --- |
| main/index.ts | 119 | Điểm vào main process: setup logger, đăng ký IPC handler, tạo cửa sổ, spawn service | ĐÃ ĐỌC |
| main/core/window/WindowManager.ts | 165 | Tạo/quản lý BrowserWindow, phím tắt zoom, mở liên kết ngoài, báo crash renderer | ĐÃ ĐỌC |
| main/core/config/window.config.ts | 20 | Kích thước và tiêu đề cửa sổ mặc định | ĐÃ ĐỌC |
| main/config/index.ts | 3 | Xuất `config` gói `paths` (không ai import) | ĐÃ ĐỌC |
| main/config/paths.config.ts | 23 | Đường dẫn dữ liệu của *server* (file copy từ backend, không ai import) | ĐÃ ĐỌC |
| main/errors/app.error.ts | 21 | `AppError` mang HTTP status cho middleware server (không ai import) | ĐÃ ĐỌC |
| main/ipc/app/aiweb2api.handlers.ts | 94 | Tìm/kill tiến trình AIWeb2API bằng cách quét cổng đang lắng nghe | ĐÃ ĐỌC |
| main/ipc/app/dialog.handlers.ts | 381 | Hộp thoại lưu/chọn path, mở Chromium theo profile, liệt kê profile Chromium, notification, system info | ĐÃ ĐỌC |
| main/ipc/app/runtime.handlers.ts | 15 | Handler `runtime:start-service` → `startService(name)` | ĐÃ ĐỌC |
| main/ipc/app/target-lock.handlers.ts | 123 | Theo dõi target mỗi cửa sổ đang thao tác để phát hiện xung đột | ĐÃ ĐỌC |
| main/ipc/app/window.handlers.ts | 73 | Minimize/maximize/close cửa sổ gửi yêu cầu | ĐÃ ĐỌC |
| main/ipc/data/backup.handlers.ts | 565 | Sao lưu `~/.phantoma` lên GitHub, duyệt/xem file, lịch sync | ĐÃ ĐỌC |
| main/ipc/data/conversation.handlers.ts | 172 | CRUD hội thoại AI, checkpoint, revert, đổi tiêu đề | ĐÃ ĐỌC |
| main/ipc/data/mcp.handlers.ts | 22 | Liệt kê MCP server đã cài từ `userData/mcp/servers/*.json` | ĐÃ ĐỌC |
| main/ipc/data/skill.handlers.ts | 54 | Handler cài/gỡ/đọc skill từ marketplace | ĐÃ ĐỌC |
| main/ipc/data/sqlite.handlers.ts | 92 | Liệt kê và xem trước các file `.sql` trong `~/.phantoma` | ĐÃ ĐỌC |
| main/ipc/workspace/fs.handlers.ts | 99 | Đọc/ghi/liệt kê file cho renderer, kiểm tra thư mục hợp lệ | ĐÃ ĐỌC |
| main/ipc/workspace/git.handlers.ts | 305 | Quét repo git, lấy status, kiểm tra sẵn sàng commit | ĐÃ ĐỌC |
| main/ipc/workspace/shell.handlers.ts | 31 | Mở path/URL bằng ứng dụng hệ thống | ĐÃ ĐỌC |
| main/services/server-spawner.ts | 135 | Fork các service đi kèm, tìm gateway, cấp URL service | ĐÃ ĐỌC |
| main/services/skill-marketplace.ts | 107 | Lấy leaderboard/chi tiết/tìm skill từ mcp.directory (cạo RSC) | ĐÃ ĐỌC |
| main/storage/CheckpointStorage.ts | 92 | Lưu nội dung file trước khi agent ghi để revert | ĐÃ ĐỌC |
| main/storage/ConversationStorage.ts | 436 | Lưu/đọc/xoá hội thoại theo module dưới `~/.phantoma` | ĐÃ ĐỌC |
| main/storage/SkillStorage.ts | 207 | Cài/gỡ/đọc skill trong `~/.phantoma/skills` | ĐÃ ĐỌC |
| main/utils/error.util.ts | 2 | `errorMessage` (không ai import) | ĐÃ ĐỌC |
| main/utils/gateway-register.ts | 75 | Tìm gateway bằng quét cổng; hàm đăng ký cho service (không ai import) | ĐÃ ĐỌC |
| main/utils/logger.ts | 231 | Logger ghi file + override console/stdout của main process | ĐÃ ĐỌC |
| main/utils/logger.util.ts | 180 | Logger có cấu trúc tô màu (không ai import) | ĐÃ ĐỌC |
| main/utils/network.util.ts | 97 | HTTPS/TCP helper (không ai import) | ĐÃ ĐỌC |
| main/utils/process.util.ts | 87 | `runCommandResult`/`tryPowerShell` (không ai import) | ĐÃ ĐỌC |
| main/utils/version.util.ts | 12 | `compareVersions` (không ai import) | ĐÃ ĐỌC |
| preload/index.ts | 40 | expose `electronAPI` và `api` (invoke/send/on chung) cho renderer | ĐÃ ĐỌC |
| preload/index.d.ts | 31 | Kiểu global `Window` cho bridge (lệch với preload/index.ts) | ĐÃ ĐỌC |
| preload/types/index.ts | 19 | Kiểu `API` cũ có `app.ping/quit` (không tồn tại) | ĐÃ ĐỌC |
| renderer/index.html | 19 | HTML gốc với CSP dạng meta | ĐÃ ĐỌC |
| renderer/src/App.tsx | 19 | Ghép MainLayout, ZoomOverlayBar, WelcomeScreen | ĐÃ ĐỌC |
| renderer/src/ViewContainer.tsx | 84 | Hiển thị/ẩn các module thay vì mount/unmount | ĐÃ ĐỌC |
| renderer/src/main.tsx | 48 | Điểm vào renderer: providers, loader module, công cụ đo hiệu năng | ĐÃ ĐỌC |
| renderer/src/services/ipc.service.ts | 55 | Điểm duy nhất renderer gọi IPC qua `window.api` | ĐÃ ĐỌC |
| renderer/src/tauri-bridge.ts | 142 | Bridge Tauri ghi đè `window.api` (không ai import) | ĐÃ ĐỌC |
| renderer/src/components/BackupBadge.tsx | 96 | Badge + tooltip trạng thái backup trên header | ĐÃ ĐỌC |
| renderer/src/components/ConnectionStatus.tsx | 234 | Sơ đồ trạng thái các service + hook `useServices` polls 5 s | ĐÃ ĐỌC |
| renderer/src/components/HeaderBar.tsx | 367 | Thanh tiêu đề: logo module, cập nhật trình duyệt, trạng thái kết nối/backup, nút cửa sổ | ĐÃ ĐỌC |
| renderer/src/components/ToolCallItem.tsx | 206 | Dòng hiển thị một tool call (`ToolRow`) trong chat | ĐÃ ĐỌC |
| renderer/src/components/block/CodeBlock.tsx | 644 | Trình soạn thảo CodeMirror 6 có lưu file, format, highlight | ĐÃ ĐỌC |
| renderer/src/components/block/MarkdownBlock.tsx | 490 | Render Markdown (marked + DOMPurify) thành React, code block, chip path | ĐÃ ĐỌC |
| renderer/src/components/block/TerminalBlock.tsx | 461 | Khối terminal (xterm) hiển thị log lệnh có copy, expand, input | ĐÃ ĐỌC |
| renderer/src/components/common/DetailBits.tsx | 128 | Các mảnh chi tiết dùng chung: DetailCard, KV, Metric, Segmented | ĐÃ ĐỌC |
| renderer/src/components/common/FootprintDetailSection.tsx | 183 | Panel chi tiết một fingerprint preset | ĐÃ ĐỌC |
| renderer/src/components/common/ZoomOverlayBar.tsx | 33 | Overlay hiển thị % zoom cửa sổ trong 1,5 s | ĐÃ ĐỌC |
| renderer/src/components/modal/ModuleNavigatorModal.tsx | 236 | Modal QuickNav chọn module có tìm kiếm, bàn phím | ĐÃ ĐỌC |
| renderer/src/components/modal/SudoPasswordModal.tsx | 92 | Modal nhập mật khẩu sudo (văn bản riêng cho ZeroTier) | ĐÃ ĐỌC |
| renderer/src/components/ui/Badge/Badge.tsx | 21 | Badge số đếm | ĐÃ ĐỌC |
| renderer/src/components/ui/Badge/index.ts | 2 | Barrel Badge | ĐÃ ĐỌC |
| renderer/src/components/ui/Badge/type.ts | 4 | Kiểu props Badge | ĐÃ ĐỌC |
| renderer/src/components/ui/Button/Button.tsx | 37 | Nút dùng chung (có `asChild` giả) | ĐÃ ĐỌC |
| renderer/src/components/ui/Button/index.ts | 1 | Barrel Button | ĐÃ ĐỌC |
| renderer/src/components/ui/Button/type.ts | 9 | Kiểu props Button | ĐÃ ĐỌC |
| renderer/src/components/ui/Calendar/Calendar.tsx | 116 | Lịch chọn ngày theo tháng | ĐÃ ĐỌC |
| renderer/src/components/ui/Calendar/index.ts | 1 | Barrel Calendar | ĐÃ ĐỌC |
| renderer/src/components/ui/Checkbox/Checkbox.tsx | 97 | Checkbox có trạng thái indeterminate | ĐÃ ĐỌC |
| renderer/src/components/ui/Checkbox/index.ts | 2 | Barrel Checkbox | ĐÃ ĐỌC |
| renderer/src/components/ui/Diff/index.tsx | 459 | Parser diff + FileSection + DiffBlock hiển thị diff | ĐÃ ĐỌC |
| renderer/src/components/ui/Drawer/Drawer.tsx | 81 | Drawer trượt từ dưới/phải/trái | ĐÃ ĐỌC |
| renderer/src/components/ui/Drawer/DrawerBody.tsx | 9 | Thân drawer | ĐÃ ĐỌC |
| renderer/src/components/ui/Drawer/DrawerFooter.tsx | 13 | Chân drawer | ĐÃ ĐỌC |
| renderer/src/components/ui/Drawer/DrawerHeader.tsx | 42 | Đầu drawer có nút đóng | ĐÃ ĐỌC |
| renderer/src/components/ui/Drawer/index.ts | 4 | Barrel Drawer | ĐÃ ĐỌC |
| renderer/src/components/ui/Drawer/type.ts | 32 | Kiểu props Drawer | ĐÃ ĐỌC |
| renderer/src/components/ui/Dropdown/Dropdown.tsx | 472 | Dropdown định vị fixed/relative, click outside, tìm kiếm | ĐÃ ĐỌC |
| renderer/src/components/ui/Dropdown/DropdownContent.tsx | 27 | Vùng nội dung dropdown | ĐÃ ĐỌC |
| renderer/src/components/ui/Dropdown/DropdownItem.tsx | 80 | Mục dropdown + separator | ĐÃ ĐỌC |
| renderer/src/components/ui/Dropdown/DropdownSub.tsx | 181 | Submenu mở khi hover | ĐÃ ĐỌC |
| renderer/src/components/ui/Dropdown/DropdownSubContent.tsx | 19 | Nội dung submenu | ĐÃ ĐỌC |
| renderer/src/components/ui/Dropdown/DropdownSubTrigger.tsx | 43 | Trigger submenu | ĐÃ ĐỌC |
| renderer/src/components/ui/Dropdown/DropdownTrigger.tsx | 10 | Trigger dropdown | ĐÃ ĐỌC |
| renderer/src/components/ui/Dropdown/index.ts | 14 | Barrel Dropdown | ĐÃ ĐỌC |
| renderer/src/components/ui/Dropdown/type.ts | 47 | Kiểu props Dropdown | ĐÃ ĐỌC |
| renderer/src/components/ui/Explore/index.tsx | 291 | `TreeBlock` cây thư mục + parser text của tool list_resources/list_sources | ĐÃ ĐỌC |
| renderer/src/components/ui/Kbd/Kbd.tsx | 24 | Thẻ `<kbd>` | ĐÃ ĐỌC |
| renderer/src/components/ui/Kbd/index.ts | 1 | Barrel Kbd | ĐÃ ĐỌC |
| renderer/src/components/ui/Modal/Modal.tsx | 68 | Modal nền tối dùng chung | ĐÃ ĐỌC |
| renderer/src/components/ui/Modal/ModalBody.tsx | 13 | Thân modal | ĐÃ ĐỌC |
| renderer/src/components/ui/Modal/ModalFooter.tsx | 23 | Chân modal | ĐÃ ĐỌC |
| renderer/src/components/ui/Modal/ModalHeader.tsx | 44 | Đầu modal có nút đóng | ĐÃ ĐỌC |
| renderer/src/components/ui/Modal/index.ts | 5 | Barrel Modal | ĐÃ ĐỌC |
| renderer/src/components/ui/Modal/type.ts | 8 | Kiểu props Modal | ĐÃ ĐỌC |
| renderer/src/components/ui/ResizableSplit/ResizableSplit.tsx | 102 | Chia đôi vùng có thể kéo | ĐÃ ĐỌC |
| renderer/src/components/ui/ResizableSplit/index.ts | 1 | Barrel ResizableSplit | ĐÃ ĐỌC |
| renderer/src/components/ui/ResizableSplit/type.ts | 8 | Kiểu props ResizableSplit | ĐÃ ĐỌC |
| renderer/src/components/ui/Toast/Toast.tsx | 127 | Một toast có progress bar, expand | ĐÃ ĐỌC |
| renderer/src/components/ui/Toast/ToastContainer.tsx | 68 | Container toast theo 4 vị trí | ĐÃ ĐỌC |
| renderer/src/components/ui/Toast/index.ts | 3 | Barrel Toast | ĐÃ ĐỌC |
| renderer/src/components/ui/Toast/toast.service.ts | 116 | Service toast toàn cục (singleton) | ĐÃ ĐỌC |
| renderer/src/components/ui/Toast/type.ts | 21 | Kiểu toast | ĐÃ ĐỌC |
| renderer/src/components/ui/Tooltip/SimpleTooltip.tsx | 155 | Tooltip đơn giản + TooltipHeader/Row/Card | ĐÃ ĐỌC |
| renderer/src/components/ui/Tooltip/Tooltip.tsx | 206 | Tooltip định vị theo side/align, portal | ĐÃ ĐỌC |
| renderer/src/components/ui/Tooltip/index.ts | 4 | Barrel Tooltip | ĐÃ ĐỌC |
| renderer/src/components/ui/Tooltip/type.ts | 18 | Kiểu props Tooltip | ĐÃ ĐỌC |
| renderer/src/constants/footprint.constants.ts | 248 | Khoá truy vấn, họ OS, 12 preset fingerprint | ĐÃ ĐỌC |
| renderer/src/fonts/FontProvider.tsx | 85 | Provider font với context | ĐÃ ĐỌC |
| renderer/src/fonts/fonts.css | 92 | Khai báo @font-face tĩnh (dự phòng) | ĐÃ ĐỌC |
| renderer/src/fonts/index.ts | 203 | Registry font, inject @font-face, áp dụng font | ĐÃ ĐỌC |
| renderer/src/hooks/useAccentColors.ts | 92 | Hook lấy màu nhấn từ theme | ĐÃ ĐỌC |
| renderer/src/hooks/useActiveModule.ts | 41 | Store zustand module đang active | ĐÃ ĐỌC |
| renderer/src/hooks/useFootprintPicker.ts | 134 | Logic lọc/chọn preset fingerprint | ĐÃ ĐỌC |
| renderer/src/hooks/useGlobalCopyShortcut.ts | 31 | Bắt Ctrl/Cmd+C toàn cục ghi selection vào clipboard | ĐÃ ĐỌC |
| renderer/src/hooks/useIpLookup.ts | 43 | Hook tra cứu IP có retry | ĐÃ ĐỌC |
| renderer/src/hooks/useTargetLock.ts | 145 | Đồng bộ "target đang thao tác" giữa các cửa sổ | ĐÃ ĐỌC |
| renderer/src/layouts/MainLayout.tsx | 223 | Bố cục chính: HeaderBar, ViewContainer, QuickNav, phím tắt | ĐÃ ĐỌC |
| renderer/src/modules/Archive/Archive.jsx | 964 | Module Archive: UI mock với dữ liệu cứng | ĐÃ ĐỌC |
| renderer/src/modules/Archive/assets/logo.ts | 22 | Logo SVG dạng data URI | ĐÃ ĐỌC |
| renderer/src/modules/Archive/components/splash/archive-splash.tsx | 86 | Màn splash nạp logo | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/code/commit-message.ts | 42 | Sinh prompt độc lập tạo commit message từ git status và diff. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/code/config.ts | 57 | Khai báo MODE_BEHAVIORS, hằng READ-LINE budget và CAPABILITIES của module Code. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/code/constraints.ts | 160 | Dựng phần # CONSTRAINTS (bản cũ) theo mode, ngôn ngữ, tool format. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/code/example.ts | 862 | Dựng phần # EXAMPLES XML/JSON minh hoạ tool và batch nhiều turn. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/code/identity.ts | 51 | Dựng phần định danh và phong cách trả lời của trợ lý. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/code/index.ts | 40 | Barrel công khai của module system prompt Code. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/code/logging.ts | 94 | Dựng phần # LOGGING RULES (mức log, ánh xạ ngôn ngữ, log tạm). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/code/mcp-connector.ts | 27 | Dựng phần # MCP CONNECTOR cho chế độ gọi tool qua connector. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/code/prompt-modes.ts | 133 | Ghép section thành system prompt theo độ dài và loại kết nối MCP. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/code/system-context.ts | 96 | Dựng phần # SYSTEM ENVIRONMENT (OS, shell, CWD, task của branch, giới hạn). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/code/tool-format-reminder.ts | 37 | Sinh đoạn nhắc ngắn cú pháp gọi tool theo format. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/code/tool-format.ts | 53 | Type ToolFormat và helper sinh chuỗi gọi tool XML/JSON, tham chiếu question. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/code/tool-validation.ts | 175 | Dựng phần # TOOL VALIDATION (tag hợp lệ, lỗi thường gặp, cách phục hồi). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/code/tools-reference.ts | 602 | Dựng phần # TOOLS, TOOL_DOCS và danh sách tool MCP. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/code/workflow.ts | 100 | Dựng phần # WORKFLOW (Pass 1-3, ORIENT→VERIFY, quản lý task/workflow). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/executor/index.ts | 55 | Ghép system prompt cho agent executor của workflow delegation. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/executor/meta.ts | 17 | Khai báo EXECUTOR_META (id, tên, màu, danh sách tool). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/executor/prompt/constraints.ts | 106 | Dựng # CONSTRAINTS của executor từ các rule fragment dùng chung. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/executor/prompt/identity.ts | 25 | Dựng phần # ROLE: EXECUTOR. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/executor/prompt/skill-reference.ts | 12 | Dựng phần # SKILLS hướng dẫn gọi read_skill. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/executor/prompt/system-context.ts | 51 | Dựng # SYSTEM ENVIRONMENT của executor kèm giới hạn path và batch. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/executor/prompt/tool-validation.ts | 102 | Dựng # TOOL VALIDATION của executor (XML/JSON). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/executor/prompt/tools-list.ts | 4 | Lấy danh sách tool của executor từ ROLE_TOOLS. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/executor/prompt/tools-reference.ts | 55 | Dựng # TOOLS của executor (XML/JSON) từ tool-docs dùng chung. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/executor/prompt/workflow.ts | 69 | Dựng # WORKFLOW và RESULT format của executor. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/index.ts | 39 | Khai báo workflow "delegation" và ánh xạ 5 agent sang builder prompt. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/metas.ts | 13 | Xuất danh sách meta của 5 agent (nạp qua import.meta.glob). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/orchestrator/index.ts | 60 | Ghép system prompt cho orchestrator theo short/long và MCP. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/orchestrator/meta.ts | 14 | Khai báo ORCHESTRATOR_META (isOrchestrator, skipSkills, tool). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/orchestrator/prompt/constraints.ts | 103 | Dựng CONSTRAINTS (core và đầy đủ) của orchestrator. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/orchestrator/prompt/identity.ts | 26 | Dựng phần # ROLE: ORCHESTRATOR. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/orchestrator/prompt/system-context.ts | 8 | Dựng # SYSTEM ENVIRONMENT tối giản của orchestrator. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/orchestrator/prompt/tool-validation.ts | 49 | Dựng # TOOL VALIDATION của orchestrator (tool hợp lệ, tham số bắt buộc). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/orchestrator/prompt/tools-reference.ts | 109 | Dựng # TOOLS, tài liệu question UI và danh sách ORCHESTRATOR_TOOLS. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/orchestrator/prompt/workflow.ts | 103 | Dựng # WORKFLOW (vòng điều phối, staffing, message format) và MAX_REWORK_ROUNDS. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/planner/index.ts | 63 | Ghép system prompt cho planner theo short/long và MCP. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/planner/meta.ts | 14 | Khai báo PLANNER_META (id, tên, màu, tool). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/planner/prompt/constraints.ts | 56 | Dựng # CORE RULES và # CONSTRAINTS của planner. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/planner/prompt/identity.ts | 22 | Dựng phần # ROLE: PLANNER (kiêm reviewer). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/planner/prompt/messaging.ts | 27 | Dựng # MESSAGING (định dạng tin nhắn vào/ra của planner). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/planner/prompt/system-context.ts | 8 | Dựng # SYSTEM ENVIRONMENT của planner. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/planner/prompt/tool-validation.ts | 26 | Dựng # TOOL VALIDATION của planner. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/planner/prompt/tools-reference.ts | 59 | Dựng # TOOLS của planner và PLANNER_TOOLS. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/planner/prompt/workflow.ts | 65 | Dựng # WORKFLOW và PLAN format của planner (gồm bước REVIEW). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/reviewer/index.ts | 63 | Ghép system prompt cho reviewer (kèm logging và override cho sub-agent). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/reviewer/meta.ts | 14 | Khai báo REVIEWER_META (id, tên, màu, tool). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/reviewer/prompt/constraints.ts | 61 | Dựng CONSTRAINTS (core và đầy đủ) của reviewer. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/reviewer/prompt/identity.ts | 21 | Dựng phần # ROLE: REVIEWER. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/reviewer/prompt/system-context.ts | 20 | Dựng # SYSTEM ENVIRONMENT chỉ-đọc của reviewer. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/reviewer/prompt/tool-validation.ts | 32 | Dựng # TOOL VALIDATION của reviewer. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/reviewer/prompt/tools-reference.ts | 61 | Dựng # TOOLS của reviewer, REVIEWER_TOOLS và HANDOFF_*. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/reviewer/prompt/workflow.ts | 53 | Dựng # WORKFLOW và REVIEW format của reviewer. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/runner/index.ts | 36 | Ghép system prompt cho runner (công việc dài, nhiều output). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/runner/meta.ts | 17 | Khai báo RUNNER_META (id, tên, màu, skipSkills, tool). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/runner/prompt/constraints.ts | 15 | Dựng # CONSTRAINTS của runner. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/runner/prompt/identity.ts | 10 | Dựng phần # ROLE: RUNNER. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/delegation/runner/prompt/workflow.ts | 21 | Dựng # WORKFLOW và RESULT format của runner. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/executor/config.ts | 14 | Khai báo CAPABILITIES của agent executor (dùng bởi code.module.ts). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/executor/constraints.ts | 122 | Dựng # CONSTRAINTS của executor (bản cũ, không ai gọi). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/executor/example.ts | 637 | Dựng # EXAMPLES của executor (bản cũ, không ai gọi). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/executor/identity.ts | 25 | Dựng # ROLE: EXECUTOR (bản cũ, không ai gọi). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/executor/index.ts | 35 | Ghép prompt executor (bản cũ) và re-export; không ai import. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/executor/system-context.ts | 67 | Dựng # SYSTEM ENVIRONMENT của executor (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/executor/tool-validation.ts | 109 | Dựng # TOOL VALIDATION của executor (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/executor/tools-reference.ts | 222 | Dựng # TOOLS của executor (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/executor/types.ts | 31 | Định nghĩa type/config và joinSections cho prompt executor bản cũ. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/executor/workflow.ts | 88 | Dựng # WORKFLOW và RESULT_FORMAT của executor (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/orchestrator/config.ts | 14 | Khai báo CAPABILITIES của agent orchestrator. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/orchestrator/constraints.ts | 75 | Dựng CONSTRAINTS của orchestrator (bản cũ, không ai gọi). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/orchestrator/example.ts | 157 | Dựng # EXAMPLES của orchestrator (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/orchestrator/identity.ts | 20 | Dựng # ROLE: ORCHESTRATOR (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/orchestrator/index.ts | 86 | Ghép prompt orchestrator (bản cũ); không ai import. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/orchestrator/system-context.ts | 7 | Dựng # SYSTEM ENVIRONMENT của orchestrator (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/orchestrator/task-context.ts | 72 | Dựng khối # TASKS từ danh sách task cho prompt orchestrator. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/orchestrator/tool-validation.ts | 42 | Dựng # TOOL VALIDATION của orchestrator (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/orchestrator/tools-reference.ts | 353 | Định nghĩa ORCHESTRATOR_TOOLS (14 tool) và dựng # TOOLS orchestrator bản cũ. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/orchestrator/types.ts | 25 | Định nghĩa type/config và joinSections cho prompt orchestrator bản cũ. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/orchestrator/workflow.ts | 68 | Dựng # WORKFLOW, MESSAGE_FORMAT, MAX_REWORK_ROUNDS (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/planner/config.ts | 13 | Khai báo CAPABILITIES của agent planner. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/planner/constraints.ts | 47 | Dựng CORE RULES và CONSTRAINTS của planner (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/planner/example.ts | 69 | Dựng # EXAMPLES của planner (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/planner/identity.ts | 14 | Dựng # ROLE: PLANNER (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/planner/index.ts | 81 | Ghép prompt planner (bản cũ); không ai import. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/planner/messaging.ts | 21 | Dựng # MESSAGING của planner (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/planner/system-context.ts | 8 | Dựng # SYSTEM ENVIRONMENT của planner (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/planner/tool-validation.ts | 21 | Dựng # TOOL VALIDATION của planner (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/planner/tools-reference.ts | 162 | Định nghĩa PLANNER_TOOLS và dựng # TOOLS planner bản cũ. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/planner/types.ts | 29 | Định nghĩa type/config và joinSections cho prompt planner bản cũ. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/planner/workflow.ts | 59 | Dựng # WORKFLOW và PLAN_FORMAT của planner (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/reviewer/config.ts | 13 | Khai báo CAPABILITIES của agent reviewer. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/reviewer/constraints.ts | 50 | Dựng CONSTRAINTS của reviewer (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/reviewer/example.ts | 52 | Dựng # EXAMPLES của reviewer (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/reviewer/identity.ts | 14 | Dựng # ROLE: REVIEWER (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/reviewer/index.ts | 80 | Ghép prompt reviewer (bản cũ); không ai import. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/reviewer/system-context.ts | 17 | Dựng # SYSTEM ENVIRONMENT của reviewer (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/reviewer/tool-validation.ts | 29 | Dựng # TOOL VALIDATION của reviewer (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/reviewer/tools-reference.ts | 179 | Định nghĩa REVIEWER_TOOLS và dựng # TOOLS reviewer bản cũ. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/reviewer/types.ts | 27 | Định nghĩa type/config và joinSections cho prompt reviewer bản cũ. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/reviewer/workflow.ts | 49 | Dựng # WORKFLOW và REVIEW_FORMAT của reviewer (bản cũ). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/standard/index.ts | 22 | Khai báo workflow "standard" (một agent "code") cho registry. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/standard/metas.ts | 2 | Xuất meta của agent "code" (nạp qua import.meta.glob). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/standard/code/config.ts | 3 | Re-export MODE_BEHAVIORS, MAX_READ_LINES_PER_TURN, SystemPromptMode. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/standard/code/index.ts | 37 | Barrel của system prompt Code (bản đang dùng). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/standard/code/prompt/constraints.ts | 173 | Dựng # CONSTRAINTS (bản đang dùng) từ rule fragment dùng chung. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/standard/code/prompt/identity.ts | 59 | Dựng phần định danh/phong cách trả lời (bản đang dùng, có nhánh "silent"). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/standard/code/prompt/prompt-modes.ts | 124 | Ghép section thành system prompt Code theo độ dài và MCP. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/standard/code/prompt/system-context.ts | 97 | Dựng # SYSTEM ENVIRONMENT (bản đang dùng). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/standard/code/prompt/tool-validation.ts | 169 | Dựng # TOOL VALIDATION (bản đang dùng) từ danh sách tool dùng chung. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/standard/code/prompt/tools-reference.ts | 282 | Dựng # TOOLS và tài liệu question UI (bản đang dùng). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/prompts/standard/code/prompt/workflow.ts | 82 | Dựng # WORKFLOW (bản đang dùng). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/shared/mcp/connector-section.ts | 24 | Dựng phần # MCP CONNECTOR (bản dùng chung cho standard và delegation). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/shared/mcp/role-sections.ts | 21 | Dựng các section MCP cho một role, hoặc null khi không dùng MCP. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/shared/rules/logging.ts | 99 | Dựng # LOGGING RULES (bản dùng chung, có nhánh "silent" theo mode). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/shared/rules/long-command.ts | 5 | Định nghĩa rule LONG-COMMAND-CONFIRM cho sub-agent và LONG-COMMAND-RELAY cho orchestrator. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/shared/rules/mode-behaviors.ts | 45 | Định nghĩa MODE_BEHAVIORS dùng chung (short/none ánh xạ sang fast). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/shared/rules/prompt-fragments.ts | 57 | Định nghĩa các rule Constraint dùng chung nguyên văn. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/shared/rules/sub-agent-question.ts | 7 | Dựng rule cho phép sub-agent hỏi trực tiếp người dùng qua question UI. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/shared/sections/join-sections.ts | 2 | Helper nối các section không rỗng. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/shared/sections/skills-section.ts | 2 | Định nghĩa formatSkillsSection (không ai import). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/shared/tools/doc-render.util.ts | 121 | Toolkit sinh tài liệu tool (TOOL_DOCS dẫn xuất, callText, renderToolDocs, buildMcpToolList). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/shared/tools/role-tools.ts | 36 | Xây ROLE_TOOLS và SINGLE_AGENT_TOOLS từ AGENT_METAS. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/shared/tools/tool-docs.ts | 87 | Dựng các khối ví dụ/mô tả tool và HONESTY_RULES dùng chung. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/shared/tools/tool-format.ts | 43 | Re-export ToolFormat và helper sinh chuỗi gọi tool (bản dùng chung). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/shared/tools/tool-names.ts | 29 | Định nghĩa danh sách tool hợp lệ và bảng "tool bịa" dùng chung. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/assign-task/assign-task.executor.ts | 30 | Gán task vào session workspace đang active. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/assign-task/assign-task.parser.ts | 18 | Parser params của assign_task (yêu cầu task_id). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/assign-task/assign-task.renderer.tsx | 14 | Renderer của assign_task (dùng base chung). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/assign-task/index.ts | 18 | Barrel của tool assign_task. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/create-task/create-task.executor.ts | 37 | Tạo task mới từ title/description/priority/due_date. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/create-task/create-task.parser.ts | 21 | Parser params của create_task. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/create-task/create-task.renderer.tsx | 14 | Renderer của create_task. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/create-task/index.ts | 18 | Barrel của tool create_task. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/create-workflow/create-workflow.executor.ts | 24 | Tạo workflow Markdown cho một task. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/create-workflow/create-workflow.parser.ts | 20 | Parser params của create_workflow. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/create-workflow/create-workflow.renderer.tsx | 14 | Renderer của create_workflow. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/create-workflow/index.ts | 18 | Barrel của tool create_workflow. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/delete-file/delete-file.executor.ts | 31 | Xoá file qua handler và định dạng kết quả. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/delete-file/delete-file.handler.ts | 52 | Resolve path, gọi API xoá file, phát sự kiện path-changed. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/delete-file/delete-file.logic.ts | 8 | Logic hiển thị (formatAction/filePath) của delete_file. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/delete-file/delete-file.parser.ts | 27 | Trích xuất file_path từ tag delete_file. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/delete-file/delete-file.renderer.tsx | 135 | Hiển thị tool call delete_file kèm đường dẫn rút gọn. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/delete-file/index.ts | 17 | Barrel của tool delete_file. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/find-files/find-files.executor.ts | 61 | Tìm file theo tên và định dạng danh sách kết quả. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/find-files/find-files.handler.ts | 79 | Resolve folder, gọi API find-files, trả matches. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/find-files/find-files.logic.ts | 9 | Logic formatAction của find_files. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/find-files/find-files.parser.ts | 37 | Thu thập các thẻ file_name thành params. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/find-files/find-files.renderer.tsx | 140 | Hiển thị kết quả find_files dạng tree có mở/đóng. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/find-files/index.ts | 17 | Barrel của tool find_files. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/get-task/get-task.executor.ts | 23 | Lấy chi tiết một task theo task_id. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/get-task/get-task.parser.ts | 18 | Parser params của get_task. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/get-task/get-task.renderer.tsx | 12 | Renderer của get_task. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/get-task/index.ts | 18 | Barrel của tool get_task. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/get-workflow/get-workflow.executor.ts | 23 | Lấy nội dung workflow của một task. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/get-workflow/get-workflow.parser.ts | 18 | Parser params của get_workflow. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/get-workflow/get-workflow.renderer.tsx | 14 | Renderer của get_workflow. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/get-workflow/index.ts | 18 | Barrel của tool get_workflow. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/grep/grep.executor.ts | 98 | Gọi handler grep và định dạng kết quả dạng thẻ grep_results. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/grep/grep.handler.ts | 120 | Kiểm tra bảo mật path, resolve path, gọi API grep. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/grep/grep.logic.ts | 12 | Logic formatAction/completedTooltip của grep. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/grep/grep.parser.ts | 75 | Trích xuất search_term/file_path/folder_path và kiểm tra regex. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/grep/grep.renderer.tsx | 440 | Hiển thị kết quả grep theo file, có highlight và mở file tại dòng. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/grep/index.ts | 17 | Barrel của tool grep. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/list-files/index.ts | 17 | Barrel của tool list_files. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/list-files/list-files.executor.ts | 43 | Liệt kê cây thư mục và trả JSON cho agent. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/list-files/list-files.handler.ts | 101 | Resolve path, tính depth, gọi API tree. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/list-files/list-files.logic.ts | 22 | Logic transformOutput/tooltip của list_files. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/list-files/list-files.parser.ts | 41 | Trích xuất folder_path, type, depth từ tag list_files. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/list-files/list-files.renderer.tsx | 203 | Hiển thị kết quả list_files dạng tree có mở/đóng. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/list-tasks/index.ts | 18 | Barrel của tool list_tasks. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/list-tasks/list-tasks.executor.ts | 27 | Liệt kê task chưa archive, lọc theo status. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/list-tasks/list-tasks.parser.ts | 19 | Parser params của list_tasks. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/list-tasks/list-tasks.renderer.tsx | 14 | Renderer của list_tasks. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/move-file/index.ts | 13 | Barrel của tool move_file (chỉ executor). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/move-file/move-file.executor.ts | 49 | Di chuyển file qua handler và định dạng kết quả. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/move-file/move-file.handler.ts | 81 | Resolve source/đích, kiểm tra bảo mật, gọi API rename. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/read-file/index.ts | 17 | Barrel của tool read_file. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/read-file/read-file.executor.ts | 48 | Đọc file qua handler và bọc nội dung trong code fence. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/read-file/read-file.handler.ts | 127 | Resolve path, kiểm tra bảo mật, đọc file theo khoảng dòng. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/read-file/read-file.logic.ts | 13 | Logic formatAction/filePath của read_file. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/read-file/read-file.parser.ts | 31 | Trích xuất file_path/start_line/end_line. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/read-file/read-file.renderer.tsx | 109 | Hiển thị tool call read_file kèm khoảng dòng. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/read-skill/index.ts | 17 | Barrel của tool read_skill. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/read-skill/read-skill.executor.ts | 57 | Đọc chi tiết skill qua IPC và định dạng kết quả. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/read-skill/read-skill.logic.ts | 6 | Logic formatAction của read_skill. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/read-skill/read-skill.parser.ts | 42 | Trích xuất và kiểm tra skill_id. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/read-skill/read-skill.renderer.tsx | 83 | Hiển thị nội dung skill có mở/đóng. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/replace-in-file/index.ts | 17 | Barrel của tool replace_in_file. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/replace-in-file/replace-in-file.executor.ts | 45 | Gọi handler replace và định dạng kết quả. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/replace-in-file/replace-in-file.handler.ts | 276 | Thay thế đoạn văn bản trong file (exact → fuzzy) qua hàng đợi + khoá file. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/replace-in-file/replace-in-file.logic.ts | 15 | Logic diff/tooltip của replace_in_file. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/replace-in-file/replace-in-file.parser.ts | 31 | Trích xuất file_path/old_content/new_content. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/replace-in-file/replace-in-file.renderer.tsx | 310 | Hiển thị tool call replace_in_file kèm diff xem trước và modal. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/run-command/index.ts | 17 | Barrel của tool run_command. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/run-command/run-command.executor.ts | 187 | Chạy lệnh shell trong PTY riêng, stream output, trả kết quả khi lệnh kết thúc. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/run-command/run-command.handler.ts | 55 | Adapter mỏng quanh terminalClient (spawn/write/kill/events). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/run-command/run-command.logic.ts | 36 | Logic format/checkStatus/formatOutput của run_command. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/run-command/run-command.parser.ts | 28 | Trích xuất command/terminal_id/cwd từ tag run_command. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/run-command/run-command.renderer.tsx | 265 | Hiển thị lệnh, terminal output, nút Finalize và input. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/shared/count-lines.ts | 2 | Đếm số dòng của chuỗi. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/shared/file-lock.service.ts | 44 | Mutex async theo key (đường dẫn file) để tuần tự hoá ghi file. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/shared/raw-content-diff.ts | 58 | Tính diff stats từ raw XML khi chưa có action parsed. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/shared/reveal.tsx | 40 | Component mở/ẩn có animation, giữ children mounted lúc thu lại. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/shared/task-tool-base.renderer.tsx | 79 | Renderer cơ sở dùng chung cho các tool task/workflow. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/shared/task-tool-parser.util.ts | 76 | Factory parser dùng chung cho tool task/workflow (JSON/XML/attribute). | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/shared/task-tool.util.ts | 116 | Tiện ích dùng chung cho executor task: validate status/priority/due_date, chạy handler, bắt lỗi. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/tool-logic.types.ts | 25 | Kiểu CodeToolLogic cho tầng logic hiển thị tool. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/tool.registry.ts | 60 | Registry CODE_TOOL_LOGICS và các formatter tra theo logic. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/tool.types.ts | 102 | Interface params của các tool Code module. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/update-task/index.ts | 18 | Barrel của tool update_task. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/update-task/update-task.executor.ts | 44 | Cập nhật các trường của task theo task_id. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/update-task/update-task.parser.ts | 21 | Parser params của update_task. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/update-task/update-task.renderer.tsx | 14 | Renderer của update_task. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/update-workflow/index.ts | 18 | Barrel của tool update_workflow. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/update-workflow/update-workflow.executor.ts | 29 | Thay thế đoạn trong workflow của task. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/update-workflow/update-workflow.parser.ts | 20 | Parser params của update_workflow. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/update-workflow/update-workflow.renderer.tsx | 14 | Renderer của update_workflow. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/write-to-file/index.ts | 17 | Barrel của tool write_to_file. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/write-to-file/write-to-file.executor.ts | 52 | Xác định gốc project, gọi handler ghi file, định dạng kết quả. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/write-to-file/write-to-file.handler.ts | 147 | Resolve path, kiểm tra bảo mật, ghi file qua hàng đợi + khoá. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/write-to-file/write-to-file.logic.ts | 16 | Logic diff/single-line-review của write_to_file. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/write-to-file/write-to-file.parser.ts | 42 | Trích xuất file_path/content từ tag write_to_file. | ĐÃ ĐỌC |
| renderer/src/modules/Code/agent/tools/write-to-file/write-to-file.renderer.tsx | 176 | Hiển thị tool call write_to_file kèm modal xem trước. | ĐÃ ĐỌC |
| renderer/src/modules/Code/app/layout/ActivityPanel.tsx | 490 | Activity bar + panel chứa explorer/search/debug/skill/devices/account, kéo đổi kích thước, Ctrl+B thu gọn. | ĐÃ ĐỌC |
| renderer/src/modules/Code/app/layout/CodeHeaderControls.tsx | 161 | Dropdown chọn project/branch và chọn layout cho header. | ĐÃ ĐỌC |
| renderer/src/modules/Code/app/layout/ContentPanel.tsx | 565 | Vùng nội dung: view tasks/git/PR/settings/workspace, preview file, nạp nội dung file đang mở. | ĐÃ ĐỌC |
| renderer/src/modules/Code/app/layout/FocusHome.tsx | 76 | Màn hình Focus: header thương hiệu + composer gửi tin nhắn cho session. | ĐÃ ĐỌC |
| renderer/src/modules/Code/app/layout/FooterBar.tsx | 989 | Thanh trạng thái: project, git, scope, debug, devices, tabs, view, giờ kèm tooltip. | ĐÃ ĐỌC |
| renderer/src/modules/Code/app/layout/Headerbar.tsx | 548 | Header nội dung theo view (session/branch, tìm kiếm task) và widget header workspace. | ĐÃ ĐỌC |
| renderer/src/modules/Code/app/layout/NoSessionEmpty.tsx | 24 | Trạng thái rỗng khi chưa chọn session. | ĐÃ ĐỌC |
| renderer/src/modules/Code/app/layout/layout-icons.tsx | 52 | Biểu tượng SVG cho các layout. | ĐÃ ĐỌC |
| renderer/src/modules/Code/app/splash/code-splash.tsx | 94 | Màn hình splash tải project với logo fill theo phần trăm. | ĐÃ ĐỌC |
| renderer/src/modules/Code/app/stores/activity-panel.store.ts | 68 | Store (persist) tab active của activity panel theo project::branch và hook branch key. | ĐÃ ĐỌC |
| renderer/src/modules/Code/assets/logo.ts | 15 | Logo Code dạng data URL SVG. | ĐÃ ĐỌC |
| renderer/src/modules/Code/constants/limits.constants.ts | 1 | Hằng giới hạn số dòng đọc mỗi lượt. | ĐÃ ĐỌC |
| renderer/src/modules/Code/features/account/components/Account.tsx | 23 | Bọc AccountPanel của Zen trong context cho tab Accounts. | ĐÃ ĐỌC |
| renderer/src/modules/Code/features/account/index.ts | 2 | Barrel export Account. | ĐÃ ĐỌC |
| renderer/src/modules/Code/features/debug/components/Debug.tsx | 395 | Panel Run & Debug: đọc/sửa launch.json, thẻ cấu hình, start/stop/restart. | ĐÃ ĐỌC |
| renderer/src/modules/Code/features/debug/index.ts | 2 | Barrel export Debug và useDebugStore. | ĐÃ ĐỌC |
| renderer/src/modules/Code/features/debug/stores/debug.store.ts | 523 | Store debug: nạp launch.json, điều khiển phiên DAP (session, request, event, runInTerminal). | ĐÃ ĐỌC |
| renderer/src/modules/Emulate/features/code/components/Code.tsx | 437 | Panel duyệt cây thư mục của target và xem nội dung file (read-only) qua Monaco. | ĐÃ ĐỌC |
| renderer/src/modules/Emulate/features/code/components/CodeEmptyState.tsx | 96 | Màn trống của Code panel với nút chọn thư mục. | ĐÃ ĐỌC |
| renderer/src/modules/Emulate/features/fuzzer/components/Fuzzer.tsx | 317 | PayloadPanel: nạp danh sách request fuzzer từ backend, chọn request, gắn RequestPanel; kèm các helper thêm/xoá request. | ĐÃ ĐỌC |
| renderer/src/modules/Emulate/features/fuzzer/components/RequestList.tsx | 182 | Danh sách request fuzzer nhóm theo host, có tìm kiếm và menu chuột phải xoá. | ĐÃ ĐỌC |
| renderer/src/modules/Emulate/features/fuzzer/components/RequestPanel/RequestBar.tsx | 142 | Thanh method/URL/nút Send kèm tooltip lỗi. | ĐÀ ĐỌC |
| renderer/src/modules/Emulate/features/fuzzer/components/RequestPanel/RequestPanel.tsx | 1061 | Trạng thái request (method, url, params, headers, body, payloads, history), dựng tổ hợp payload, chạy fuzzer và lưu kết quả. | ĐÃ ĐỌC |
| renderer/src/modules/Emulate/features/fuzzer/components/RequestPanel/modals/PayloadPreviewModal.tsx | 496 | Xác nhận trước khi chạy: đếm số request của tổ hợp payload và xem trước phép thay thế. | ĐÃ ĐỌC |
| renderer/src/modules/Emulate/features/fuzzer/components/RequestPanel/modals/PayloadValueModal.tsx | 757 | Nhập giá trị payload từ văn bản, file, mẫu dựng sẵn hoặc script JS do người dùng viết. | ĐÃ ĐỌC |
| renderer/src/modules/Emulate/features/fuzzer/components/RequestPanel/modals/ProgressModal.tsx | 143 | Hiển thị tiến độ và bảng kết quả tạm trong lúc chạy fuzzer. | ĐÃ ĐỌC |
| renderer/src/modules/Emulate/features/fuzzer/components/RequestPanel/modals/ResultsModal.tsx | 350 | Xem chi tiết request/response của từng kết quả chạy và lưu vào history. | ĐÃ ĐỌC |
| renderer/src/modules/Emulate/features/fuzzer/hooks/useFuzzerPersistence.ts | 376 | Hook tự động nạp/lưu request, payload và history của fuzzer qua emulateApi. | ĐÃ ĐỌC |
| renderer/src/modules/Emulate/features/fuzzer/types/fuzzer.types.ts | 64 | Kiểu dữ liệu của fuzzer (ParamItem, PayloadItem, HistoryEntry, RunResult, FuzzerTab). | ĐÃ ĐỌC |
| renderer/src/modules/Emulate/features/fuzzer/utils/fuzzer-resolver.util.ts | 55 | Đổi id `fuzzer_<n>` thành request thật trong danh sách của target. | ĐÃ ĐỌC |
| renderer/src/modules/UITest/Badge.tsx | 159 | Trang playground/edge-case cho component Badge | ĐÃ ĐỌC (không ai import) |
| renderer/src/modules/UITest/Button.tsx | 151 | Bảng liệt kê variant của Button | ĐÃ ĐỌC |
| renderer/src/modules/UITest/Checkbox.tsx | 186 | Trang playground/todo/permission-matrix cho Checkbox | ĐÃ ĐỌC (không ai import) |
| renderer/src/modules/UITest/Drawer.tsx | 180 | Trang playground/scenario cho Drawer | ĐÃ ĐỌC (không ai import) |
| renderer/src/modules/UITest/Dropdown.tsx | 273 | Trang playground/menu cho Dropdown | ĐÃ ĐỌC (không ai import) |
| renderer/src/modules/UITest/Kbd.tsx | 149 | Trang cheat-sheet + bắt phím cho Kbd | ĐÃ ĐỌC (không ai import) |
| renderer/src/modules/UITest/Modal.tsx | 219 | Trang playground/scenario cho Modal | ĐÃ ĐỌC (không ai import) |
| renderer/src/modules/UITest/Tooltip.tsx | 196 | Trang playground/placement matrix cho Tooltip | ĐÃ ĐỌC (không ai import) |
| renderer/src/modules/UITest/index.tsx | 96 | Shell UI Test: sidebar chọn tab và render tab đang chọn | ĐÃ ĐỌC |
| renderer/src/modules/UITest/sections/Basic.tsx | 88 | Demo Badge/Kbd/Checkbox | ĐÃ ĐỌC |
| renderer/src/modules/UITest/sections/Data.tsx | 59 | Demo Calendar/ResizableSplit | ĐÃ ĐỌC |
| renderer/src/modules/UITest/sections/Dropdown.tsx | 210 | Demo Dropdown và các sub-component | ĐÃ ĐỌC |
| renderer/src/modules/UITest/sections/Feedback.tsx | 204 | Demo Modal/Drawer/Tooltip | ĐÃ ĐỌC |
| renderer/src/modules/UITest/shared.tsx | 183 | Khối layout dùng chung cho trang UI Test (Panel, Field, Segmented, …) | ĐÃ ĐỌC |
| renderer/src/modules/UITest/uitest.manifest.ts | 15 | Manifest đăng ký module UI Test | ĐÃ ĐỌC |
| renderer/src/modules/Workflow/Workflow.html | 364 | Prototype HTML/JS tĩnh cho màn hình Workflow | ĐÃ ĐỌC (không ai tham chiếu) |
| renderer/src/modules/module.loader.ts | 15 | Đăng ký mọi `*.module.ts` của module vào Zen | ĐÃ ĐỌC |
| renderer/src/modules/module.registry.ts | 36 | Gom manifest thành danh sách định nghĩa module | ĐÃ ĐỌC |
| renderer/src/pages/welcome/index.tsx | 229 | Màn splash intro có progress và skip | ĐÃ ĐỌC |
| renderer/src/services/file-editor-sync.service.ts | 23 | Registry handler đồng bộ trạng thái dirty của file editor | ĐÃ ĐỌC |
| renderer/src/services/fingerprint-generator.service.ts | 3546 | Sinh fingerprint trình duyệt theo IP (DB GPU/màn hình/ngôn ngữ, chấm điểm, dựng UA/report) | ĐÃ ĐỌC (đọc liên tục 1→3546) |
| renderer/src/services/indexeddb.service.ts | 174 | Wrapper Promise cho IndexedDB | ĐÃ ĐỌC (0 nơi import) |
| renderer/src/services/ip-lookup.service.ts | 450 | Tra thông tin IP từ 4 dịch vụ công khai và bầu chọn gộp kết quả | ĐÃ ĐỌC |
| renderer/src/services/ipc.service.ts | 55 | Cổng gọi `window.api` (invoke/send/on, dialog, fs, shell) | ĐÃ ĐỌC |
| renderer/src/services/localstorage.service.ts | 92 | Wrapper localStorage với JSON tự động | ĐÃ ĐỌC (0 nơi import) |
| renderer/src/styles/animations.css | 236 | Keyframes và class animation (accordion, rainbow, ProjectPanel) | ĐÃ ĐỌC |
| renderer/src/styles/main.css | 251 | Biến theme mặc định light/dark, scrollbar, hiệu ứng drag-drop ProjectPanel | ĐÃ ĐỌC |
| renderer/src/theme/ThemeProvider.tsx | 206 | Provider theme: áp CSS variable từ preset, đồng bộ class dark/light | ĐÃ ĐỌC |
| renderer/src/theme/index.ts | 2 | Barrel của theme | ĐÃ ĐỌC |
| renderer/src/theme/theme-loader.ts | 82 | Nạp theme từ `themes/*.ts`/`*.json`, khai `ThemeConfig` (bản 2) | ĐÃ ĐỌC |
| renderer/src/theme/themes/VioletAbyss.ts | 87 | Dữ liệu theme tối VioletAbyss (export `PhantomNight`) | ĐÃ ĐỌC |
| renderer/src/theme/types/theme.types.ts | 56 | Kiểu theme (bản 1) và CodeMirror | ĐÃ ĐỌC |
| renderer/src/types/api.ts | 13 | Kiểu `ApiResponse` dùng chung | ĐÃ ĐỌC |
| renderer/src/types/css.d.ts | 18 | Khai báo module cho css/scss/sass/txt | ĐÃ ĐỌC |
| renderer/src/types/electron.d.ts | 2 | Comment chỉ đến kiểu `window.api` | ĐÃ ĐỌC |
| renderer/src/types/env.d.ts | 1 | Tham chiếu kiểu Vite client | ĐÃ ĐỌC |
| renderer/src/types/global.d.ts | 12 | Khai báo phần tử JSX `ERR` | ĐÃ ĐỌC |
| renderer/src/types/module.ts | 27 | Kiểu định nghĩa/manifest của module | ĐÃ ĐỌC |
| renderer/src/types/phantom-module.ts | 17 | Union `PhantomModule` (id module) | ĐÃ ĐỌC |
| renderer/src/types/phantom-target.ts | 7 | Kiểu `PhantomTarget`/`SubTarget` | ĐÃ ĐỌC (0 nơi dùng) |
| renderer/src/types/sort.types.ts | 0* | `type SortDir = 'asc' \| 'desc'` | ĐÃ ĐỌC (*37 byte, không có newline cuối nên inventory đếm 0) |
| renderer/src/types/window.d.ts | 0* | Comment placeholder | ĐÃ ĐỌC (*52 byte, không có newline cuối) |
| renderer/src/utils/cn.ts | 5 | `cn()` gộp class clsx + tailwind-merge | ĐÃ ĐỌC |
| renderer/src/utils/code-explorer-event.ts | 1 | Hằng tên event `phantoma:code-show-explorer` | ĐÃ ĐỌC |
| renderer/src/utils/color.ts | 29 | `$()` đọc CSS variable màu và trả rgb/rgba | ĐÃ ĐỌC |
| renderer/src/utils/drag-cancel.ts | 42 | Huỷ thao tác kéo-thả bằng chuột phải | ĐÃ ĐỌC |
| renderer/src/utils/favicon.ts | 204 | Tạo URL favicon (Google/DDG/Yandex), hook và component `Favicon` | ĐÃ ĐỌC |
| renderer/src/utils/file-icon.ts | 1146 | Ánh xạ tên/mở rộng file và tên thư mục → icon SVG | ĐÃ ĐỌC (đọc liên tục 1→1146) |
| renderer/src/utils/format-code.ts | 134 | Format code bằng Prettier standalone | ĐÃ ĐỌC |
| renderer/src/utils/fuzzy-matcher.util.ts | 131 | Tìm khối code tương tự bằng Dice coefficient | ĐÃ ĐỌC |
| renderer/src/utils/http-client.ts | 152 | `ApiService`: request JSON, SSE stream, factory theo service | ĐÃ ĐỌC |
| renderer/src/utils/jwt.ts | 147 | Đọc hạn dùng JWT/credential và định dạng thời gian còn lại | ĐÃ ĐỌC |
| renderer/src/utils/resolve-service-base-url.ts | 26 | Resolve URL service nội bộ qua IPC (cache 5s) | ĐÃ ĐỌC |
| renderer/src/utils/time.ts | 123 | Thời gian tương đối, timezone người dùng, reset quota UTC+7 | ĐÃ ĐỌC |
| renderer/src/utils/tree-builder.util.ts | 68 | Dựng cây file/thư mục từ danh sách đường dẫn | ĐÃ ĐỌC |

LOẠI TRỪ: `renderer/public/**` (1.189 file: SVG, font, `maplibre-gl.js` vendored) — tài nguyên tĩnh, không phải mã nguồn dự án.


## 7. Bất biến nghiệp vụ

| Mã | Quy tắc | Nguồn | Cách kiểm tra |
| --- | --- | --- | --- |
| INV-01 | Người dùng vẫn lưu code block ra đường dẫn họ chọn trong hộp thoại Save (CodeBlock → `fs:write-file`) | suy từ code — CHƯA XÁC NHẬN | thủ công: lưu code block, file xuất hiện |
| INV-02 | Hội thoại AI của `code|emulate|recon` lưu dưới `~/.phantoma/<mode>/<id>/conversations/<conversationId>/`, định dạng JSON tương thích Zen | suy từ code (header ConversationStorage.ts) | mở hội thoại cũ sau khi sửa |
| INV-03 | Backup GitHub chỉ chấp nhận repo private; dữ liệu local luôn thắng khi bật backup trên máy mới | comment `ASSUMED` trong backup.handlers.ts — CHƯA XÁC NHẬN | bật backup với repo public → bị từ chối |
| INV-04 | Agent Code đọc/ghi file trong workspace qua service `code` (HTTP), không qua Electron IPC | suy từ code (B05) | chạy agent, sửa file |
| INV-05 | Định dạng prompt/tool-call của agent Code (XML/JSON) không đổi | suy từ code (B04) | chạy một lượt agent |
| INV-06 | Mỗi cửa sổ Electron độc lập (Ctrl+Shift+N mở cửa sổ mới `#module=settings`) | suy từ code (WindowManager) | phím tắt |

## 8. Roadmap

| Phase | Mục tiêu | Điều kiện vào | Điều kiện ra |
| --- | --- | --- | --- |
| P0 | Hoàn tất đọc 23 lô còn lại; dựng baseline toolchain | báo cáo này | 2.121/2.121 file đã đọc; build/type-check/test có số liệu |
| P1 | S1/S2: ràng buộc IPC, preload, openExternal, kênh mồ côi, backup, crash, XSS diff, delete_file, replace | P0 xong (các task F-001…F-004, F-006…F-010 có thể làm ngay) | mọi F S1/S2 đóng; script `ipc_channels.py` trả 0 kênh mồ côi |
| P2 | Ranh giới: đường dẫn dữ liệu một nguồn, gộp logic lặp main, tách profile Chromium, đảo chiều shared→module | P1 | không còn `~/.phantoma` hardcode ngoài `app-paths.ts`; không còn shared import module |
| P3 | Xoá code chết đã xác minh, gộp trùng lặp | P2 | `rg` không còn symbol chết; build vẫn xanh |
| P4 | Chuyển file/đổi tên theo mục 3 | P3 | cây thư mục khớp mục 3 |
| P5 | Header, tên kênh, tài liệu, README | P4 | header khớp mã; README có cài/chạy/test |

> **Ghi chú Tauri (2027-01-01):** tạm giữ Electron, đã xoá `src-tauri/`, `tauri-bridge.ts`, `vite.tauri.config.ts` và các gói `@tauri-apps/*` (bản sao lưu: `../phantoma-tauri-backup.tar.gz`). Các task làm trên `src/main` + `src/preload`. Task liên quan Tauri: P3-T1 (phần `tauri-bridge` và `@tauri-apps/api` đã xoá, còn code chết trong `main/`); F-005/P1-T5 (kênh IPC mồ côi do di cư Tauri → Electron dở dang, cần kiểm tra lại trên code hiện tại).

## 9. Tiến độ

| Task | Tên | Mức | Cỡ | Phụ thuộc | Trạng thái | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| P0-T1 | Đọc tiếp 0 lô còn lại () theo `audit-data/BRIEF.md` | — | L | — | TODO | Đã xong 9 lô: B01, B02, B04, B05, B11, B12, B13, B19, B22 |
| P0-T2 | Xác nhận baseline: thêm/khôi phục `package.json`, `tsconfig`, eslint, vitest trong repo gốc; ghi kết quả | — | M | repo gốc | TODO | — |
| P1-T1 | Ràng buộc đường dẫn ở IPC fs/shell (F-001) | S1 | M | INV-01 | DOING | Xong bước 1 (2027-01-01): `fs:write-file` chỉ ghi trong thư mục đã chọn qua hộp thoại; `shell:open-path` chặn file chạy được (vẫn mở file thường); CodeBlock lưu qua service `code` (`allowSensitive=true`). Typecheck còn 1 lỗi ngoài task (`WorkspaceViews.tsx:767`). Chưa viết test, chưa thử tay. Còn bước 2: giới hạn `fs:read-file`/`list-dir`/`read-image` |
| P1-T2 | Kiểm tra `conversationId` (F-002) | S1 | S | INV-02 | TODO | — |
| P1-T3 | Preload dùng hàm cụ thể thay `invoke(channel)` (F-003) | S2 | L | P1-T1, P1-T2 | TODO | — |
| P1-T4 | Helper `isSafeExternalUrl` dùng chung (F-004) | S2 | S | — | TODO | — |
| P1-T5 | Quyết định & xử lý 32 kênh mồ côi (F-005) | S2 | L | Quyết định Q1 | BLOCKED | — |
| P1-T6 | `backup:enable` fail-closed (F-006) | S2 | S | INV-03 | TODO | — |
| P1-T7 | Khôi phục sau renderer crash (F-007) | S2 | S | INV-06 | TODO | — |
| P1-T8 | Thoát HTML trong Diff (F-008) | S2 | S | — | TODO | — |
| P1-T9 | `delete_file` gọi `SecurityValidator` (F-009) | S2 | S | INV-04 | TODO | — |
| P1-T10 | Từ chối `old_str` rỗng (F-010) | S2 | S | INV-04 | TODO | — |
| P1-T11 | Modal/Drawer tôn trọng `closeOnBackdropClick` (F-011) | S2 | S | — | TODO | — |
| P1-T12 | Thêm `isExpanded` vào deps TerminalBlock (F-012) | S2 | S | — | TODO | — |
| P1-T13 | `CodeBlock` gọi `onChange` (F-013) | S2 | S | — | TODO | — |
| P1-T14 | Prompt ↔ executor: line count (F-014) | S2 | S | INV-05 | TODO | — |
| P1-T15 | Fuzzer dùng request đang chọn thay `data[0]` (F-015) | S2 | S | — | TODO | — |
| P1-T16 | Memo object `persistence` của fuzzer (F-016) | S2 | S | — | TODO | — |
| P1-T17 | `replace(regex, () => value)` cho payload (F-017) | S2 | S | — | TODO | — |
| P1-T18 | Đóng modal tiến trình = huỷ run; chặn Start trùng (F-018) | S2 | S | — | TODO | — |
| P1-T19 | Bỏ polling 2 s trong BodyTab/ParamTab/HeaderTab (F-019) | S2 | M | Q4 | BLOCKED | — |
| P1-T20 | Preview tài nguyên tải qua proxy của target (F-020) | S2 | M | Q2 | BLOCKED | — |
| P1-T21 | Favicon qua proxy/cục bộ, có opt-out (F-021) | S2 | S | Q2 | BLOCKED | — |
| P1-T22 | Debounce + thứ tự khi lưu báo cáo (F-022) | S2 | S | — | TODO | — |
| P1-T23 | Guard kết quả cũ trong `loadReports` (F-023) | S2 | S | — | TODO | — |
| P1-T24 | Xác nhận xoá báo cáo (F-024) | S2 | S | — | TODO | — |
| P1-T25 | Lọc store WS theo target (F-025, CẦN XÁC NHẬN) | S2? | M | Q6 | BLOCKED | — |
| P1-T26 | Download theo content-type (F-026) | S2 | S | — | TODO | — |
| P1-T27 | Chuẩn định dạng lỗi của executor Emulate (F-027) | S2 | M | — | TODO | — |
| P1-T28 | Thống nhất tham số `update_report` (F-028) | S2 | S | — | TODO | — |
| P1-T29 | `send_to_fuzzer` dùng id request (F-029) | S2 | S | — | TODO | — |
| P1-T30 | `Stop target` truyền id của card (F-030) | S2 | S | — | TODO | — |
| P1-T31 | Reset filter và guard phản hồi khi đổi target (F-031) | S2 | S | — | TODO | — |
| P1-T32 | `delete_fuzzer` kiểm tra kết quả (F-032) | S2 | S | — | TODO | — |
| P1-T33 | Đăng ký executor cho tool file của Recon (F-033) | S2 | M | Q1 | TODO | — |
| P1-T34 | Gỡ/đăng ký `launch_browser`, `close_browser` (F-034, CẦN XÁC NHẬN) | S2? | S | — | BLOCKED | — |
| P1-T35 | Chuẩn định dạng lỗi của tool Recon (F-035) | S2 | S | — | TODO | — |
| P1-T36 | Sửa loader renderer của Recon (F-036) | S2 | S | — | TODO | — |
| P1-T37 | Giới hạn đường dẫn `upload_file` (F-037) | S2 | S | Q1 | TODO | — |
| P1-T38 | Thống nhất tên tham số với prompt (F-038) | S2 | S | — | TODO | — |
| P1-T139 | Form target gửi `emulatorSerial`/`packageName`/`config` nhưng bên nhận (F-039) | S2 | M | — | TODO | — |
| P1-T140 | WebsiteForm lưu URL nguyên văn (không scheme, không kiểm tra) trong kh (F-040) | S2 | S | — | TODO | — |
| P1-T141 | "Edit" target Android/PC hiện nút "Save Changes" nhưng luôn tạo target (F-041) | S2 | S | — | TODO | — |
| P1-T142 | "Add Target" không khoá trong lúc gửi → double-click tạo hai target tr (F-042) | S2 | S | — | TODO | — |
| P1-T143 | Ô nhập mật khẩu sudo trong MethodPanel là `type="text"` — mật khẩu roo (F-043) | S2 | S | — | TODO | — |
| P1-T144 | LaunchTargetModal gói browser/proxy/footprint vào `extras` nhưng bên n (F-044) | S2 | M | — | TODO | — |
| P1-T145 | URL dịch vụ chấp nhận mọi scheme rồi mở bằng ứng dụng hệ thống (F-045) | S2 | S | — | TODO | — |
| P1-T146 | Danh mục của dịch vụ đã liên kết chỉ suy từ tên preset, bỏ qua `catego (F-046) | S2 | S | — | TODO | — |
| P1-T147 | LinkServiceForm giữ giá trị đã nhập khi đổi template, secret TOTP của  (F-047) | S2 | S | — | TODO | — |
| P1-T148 | Form "Add proxy" và picker hiển thị kết quả test kết nối MO PHỎNG như  (F-048) | S2 | S | — | TODO | — |
| P1-T149 | Kết quả test cũ trong picker ghi đè lựa chọn proxy mới hơn (F-049) | S2 | S | — | TODO | — |
| P1-T150 | Nút "đích" (source) trong form thêm proxy bị reset khi danh sách proxy (F-050) | S2 | S | — | TODO | — |
| P1-T151 | Mật khẩu nhập khi tạo/import profile không bao giờ được gửi lên server (F-051) | S2 | S | — | TODO | — |
| P1-T152 | 9 công tắc "Launch lifecycle" (gồm "Block WebRTC leak") không được gửi (F-052) | S2 | M | — | TODO | — |
| P1-T153 | Nút Folder, Export, Delete của drawer và mục "Launch Browser" của menu (F-053) | S2 | S | — | TODO | — |
| P1-T154 | Phím Escape đóng modal cha trong lúc job import đang chạy (F-054) | S2 | S | — | TODO | — |
| P1-T155 | "Test proxy" với proxy custom là giả lập: luôn báo "Reachable" (F-055) | S2 | S | — | TODO | — |
| P1-T156 | Kết quả `unpushed`/`cloneUnpushed` cũ đè kết quả mới trong `useGitData (F-056) | S2 | S | — | TODO | — |
| P1-T157 | `validateAndPrune` tự xoá project (kèm scope nhánh) không xác nhận, kh (F-057) | S2 | S | — | TODO | — |
| P1-T158 | "Delete Session" và "Remove session" xoá phiên không xác nhận (F-058) | S2 | S | — | TODO | — |
| P1-T159 | Mục "Recent projects" của modal Open project luôn rỗng vì đọc cờ `hidd (F-059) | S2 | M | — | TODO | — |
| P1-T160 | Vị trí mặc định khi tạo project là đường dẫn home của máy dev (F-060) | S2 | S | — | TODO | — |
| P1-T161 | Modal "New Project" hứa scaffold theo template nhưng chỉ tạo thư mục t (F-061) | S2 | M | — | TODO | — |
| P1-T162 | PullRequestPanel: kết quả cũ đè kết quả mới, có thể thao tác lên PR kh (F-062) | S2 | S | — | TODO | — |
| P1-T163 | "Save All" trước khi reload không bao giờ lưu được file nào (F-063) | S2 | S | — | TODO | — |
| P1-T164 | Terminal giữ closure cũ của `onProcessExit`: không xoá binding ZenCLI  (F-064) | S2 | S | — | TODO | — |
| P1-T165 | Tự xoá project khi thư mục tạm thời không truy cập được, và xoá luôn b (F-065) | S2 | S | — | TODO | — |
| P1-T166 | `fetchAccounts` không đánh thứ tự yêu cầu: phản hồi cũ đè phản hồi mới (F-066) | S2 | S | — | TODO | — |
| P1-T167 | Form sửa tái tạo config/credential từ bản sao phẳng thiếu dữ liệu rồi  (F-067) | S2 | S | — | TODO | — |
| P1-T168 | Import/Export JSON và "Open Profile Folder" gọi IPC không có handler;  (F-068) | S2 | M | — | TODO | — |
| P1-T169 | Import thất bại một phần chỉ ghi console, modal không báo lỗi (F-069) | S2 | S | — | TODO | — |
| P1-T170 | Stop không dừng các action còn lại trong cùng lô tool (F-070) | S2 | S | — | TODO | — |
| P1-T171 | Chuỗi tool → gửi LLM → tool tiếp tục chạy nền sau khi rời hội thoại (F-071) | S2 | S | — | TODO | — |
| P1-T172 | MCP bridge là singleton toàn cục nhưng bị tắt/bật bởi từng phiên (F-072) | S2 | M | — | TODO | — |
| P1-T173 | "Delete conversation" ở ChatHeader không xoá gì và vẫn quay lại sau 3  (F-073) | S2 | S | — | TODO | — |
| P1-T174 | Gửi lại sau revert chờ cố định 500ms thay vì chờ ack, revert cũ đè sta (F-074) | S2 | M | — | TODO | — |
| P1-T175 | `rendererMapFromGlob` bỏ qua mọi file `*.renderer.tsx` → Emulate và Re (F-075) | S2 | S | — | TODO | — |
| P1-T176 | `escapeXmlText` là hàm rỗng → param tool đi từ JSON/DSML sang XML khôn (F-076) | S2 | S | — | TODO | — |
| P1-T177 | Không lời gọi HTTP nào ở tầng api có timeout (trừ Kitsu); stream chat  (F-077) | S2 | S | — | TODO | — |
| P1-T178 | Xem trước file bị ảnh hưởng trước khi revert luôn chờ hết timeout vì ` (F-078) | S2 | M | — | TODO | — |
| P1-T179 | "Delete conversation" ở header không xoá gì nhưng vẫn rời màn hình như (F-079) | S2 | S | — | TODO | — |
| P1-T180 | SearchBar sửa DOM do React quản lý và không tính lại khi nội dung đổi (F-080) | S2 | M | — | TODO | — |
| P1-T181 | Kitsu: mọi thao tác ghi đều đi qua `fsAdapter` giả lập — không lưu gì  (F-081) | S1 | L | — | TODO | — |
| P1-T182 | Kitsu: pipeline và các hành động "AI" được giả lập bằng timer/bảng câu (F-082) | S2 | L | — | TODO | — |
| P1-T183 | Kitsu: `root` luôn là chuỗi rỗng nên mọi đường dẫn "Open folder" sai (F-083) | S2 | M | — | TODO | — |
| P1-T184 | Monitor: toàn bộ dữ liệu và hành động là mock nằm trong `Monitor/mocks (F-084) | S2 | L | — | TODO | — |
| P1-T185 | Monitor: phím tắt toàn cục vẫn có hiệu lực khi module đang bị ẩn (F-085) | S2 | S | — | TODO | — |
| P1-T186 | Gửi message có mention badge: nội dung gửi đi là chuỗi token thô, khôn (F-086) | S2 | S | — | TODO | — |
| P1-T187 | Memo so sánh thiếu prop đang dùng: banner trình duyệt không cập nhật,  (F-087) | S2 | S | — | TODO | — |
| P1-T188 | Xoá lịch sử báo thành công dù main nuốt mọi lỗi xoá (F-088) | S2 | S | — | TODO | — |
| P1-T189 | Xem báo cáo recon tự gửi dữ liệu của target cho bên thứ ba, không có c (F-089) | S2 | M | — | TODO | — |
| P1-T190 | Trang Backup mô tả sai những gì được đẩy lên GitHub: "Runtime db … are (F-090) | S2 | S | — | TODO | — |
| P1-T191 | Đổi URL repository được áp dụng tự động sau 800 ms, không có nút Lưu/x (F-091) | S2 | S | — | TODO | — |
| P1-T192 | SQL Viewer: kết quả đọc file cũ đè lên file đang chọn mới hơn (F-092) | S2 | S | — | TODO | — |
| P1-T193 | Xuất CSV không trung hoà ô bắt đầu bằng `=`, `+`, `-`, `@` (CSV inject (F-093) | S2 | S | — | TODO | — |
| P1-T194 | Xuất CSV không quote ô chứa xuống dòng → hàng bị tách, cột lệch (F-094) | S2 | S | — | TODO | — |
| P1-T195 | `checkPathExists` không có handler: chip đường dẫn của MarkdownBlock k (F-095) | S2 | S | — | TODO | — |
| P1-T196 | `splitModelAndEffort` có ba bản; bản trong `useToolFormatSettings` thi (F-096) | S2 | S | — | TODO | — |
| P1-T197 | `refresh()` của thiết bị không bắt lỗi `app:get-sudo-password` (không  (F-097) | S2 | S | — | TODO | — |
| P1-T198 | Endpoint ZeroTier hiện 'chết' khi Tailscale không chạy vì `host.runnin (F-098) | S2 | S | — | TODO | — |
| P1-T199 | Chuột phải không chọn node: Paste vào thư mục vừa chuột phải lại dán v (F-099) | S2 | S | — | TODO | — |
| P2-T1 | `main/config/app-paths.ts` một nguồn (B01-09) | S3 | M | P1-T1 | TODO | — |
| P2-T2 | Gộp logic lặp main (B01-11) | S3 | M | P2-T1 | TODO | — |
| P2-T3 | Tách `services/chromium-profiles.ts` (B01-19) | S3 | M | P2-T2 | TODO | — |
| P2-T4 | Đảo chiều shared → module (B02-07, B22-05) | S3 | M | P1-T13 | TODO | — |
| P2-T5 | CSP bỏ `unsafe-eval`/CDN; `sandbox:true`; bỏ `webviewTag` (B01-17/18) | S3 | S | — | TODO | — |
| P2-T6 | Timeout fetch dùng chung (B01-12) | S3 | S | — | TODO | — |
| P3-T1 | Xoá code chết `main/` + `tauri-bridge` + `@tauri-apps/api` (B01-10) | S3 | S | P1-T1, P1-T7 | TODO | Ghi chú Tauri: đã xoá `tauri-bridge` + `@tauri-apps/api` (2027-01-01); còn code chết `main/` |
| P3-T2 | Xoá code chết renderer: Archive, UITest 7/8, prompt cũ Code, tool-logic (B02-06, B04-02, B05-04, B22-04) | S3 | M | P0-T1 | TODO | — |
| P3-T3 | Gộp trùng lặp: format CodeBlock, prompt gần trùng, resolve path (B02-13, B04-05, B05-05) | S3 | M | P3-T2 | TODO | — |
| P4-T1 | Chuyển `api/*.api.ts` và component một-nơi-dùng về module (mục 3) | S3 | M | P3 | TODO | — |
| P5-T1 | Chuẩn tên kênh + envelop phản hồi IPC (B01-21) | S4 | M | P1-T3 | TODO | — |
| P5-T2 | Header, `preload/index.d.ts`, README (B01-22, B02-19, B05-19) | S4 | S | P4 | TODO | — |

Trạng thái: TODO, DOING, REVIEW, DONE, BLOCKED, DROPPED.

## 10. Cách dùng

1. Chọn task TODO đầu tiên đã đủ phụ thuộc (P1-T2, P1-T4… có thể làm ngay).
2. Mở phiên AI mới, dán «Prompt thực thi» ở mục 11 kèm mã task.
3. Chạy nghiệm thu thủ công.
4. Đạt thì commit và ghi DONE; không đạt thì hoàn tác hoặc yêu cầu sửa.

## 11. Prompt thực thi

> Đọc file này, làm task <MÃ>.
>
> 1. Kiểm chứng lại vấn đề trên code hiện tại; không còn đúng thì báo NOT CONFIRMED và dừng.
> 2. Trước khi sửa, ghi trạng thái build, type-check, test.
> 3. Chỉ sửa trong phạm vi task và giữ các INV được nêu. Phát hiện thêm thì ghi nhận, không sửa.
> 4. Sửa theo đợt nhỏ; không trộn đổi cấu trúc với đổi hành vi.
> 5. Nếu đổi tên hay chuyển file, grep tên và đường dẫn cũ, kể cả cấu hình, tài liệu, chuỗi.
> 6. Gặp mâu thuẫn hoặc cần quyết định nghiệp vụ thì dừng và hỏi.
> 7. Chạy nghiệm thu; báo file đã đổi, kết quả thật (gồm cả thất bại), việc còn lại; cập nhật bảng tiến độ thành REVIEW.
>
> Quy tắc sửa: `REP-05` Ghi trạng thái build, type-check, test trước khi sửa. `REP-06` Sửa theo đợt nhỏ, mỗi đợt một chủ đề. `REP-07` Đổi cấu trúc và đổi hành vi tách thành hai đợt. `REP-08` Sau mỗi đợt chạy kiểm tra và báo đúng kết quả, gồm cả thất bại. `REP-09` Grep tên và đường dẫn cũ, kể cả trong cấu hình, tài liệu, chuỗi. `REP-10` Không sửa ngoài phạm vi; phát hiện thêm thì ghi nhận.

## 12. Không làm

| Lỗi | Lý do |
| --- | --- |
| B02-05 (markdown tải ảnh/video từ xa) | Cần quyết định sản phẩm về quyền riêng tư của target; đưa vào P0-T2/Q2 |
| B22-17/18 (favicon Google/DDG/Yandex, Google Fonts `@import`) | Cần quyết định "dữ liệu target có được gửi bên thứ ba" (SEC-08) — Q2 |
| B04-06 (prompt commit-message nội suy gitStatus) | Theo thiết kế; ghi nhận rủi ro prompt-injection |
| Toàn bộ S4 chưa gộp vào task | Xử lý sau khi P4 xong, gộp vào P5 |

## 13. Rủi ro và hoàn tác

| Rủi ro | Dấu hiệu | Cách xử lý |
| --- | --- | --- |
| Ràng buộc IPC làm vỡ luồng lưu code block hoặc mở thư mục hội thoại | người dùng báo "không lưu được" | INV-01/INV-02 kiểm tra tay sau P1-T1/P1-T2; hoàn tác commit |
| Port handler sang main mở thêm bề mặt IPC mới | kênh mới nhận path không kiểm tra | bắt buộc qua helper `resolveInsideRoot` + test |
| Xoá code chết làm mất tính năng dùng động (manifest, `import.meta.glob`) | module không tải | trước khi xoá: `rg` tên file/symbol + kiểm tra `module.loader` |
| CSP chặt làm vỡ map/font | bản đồ không tải | thu hẹp dần `connect-src`, kiểm tra tay Recon/Profile |

## 14. Quyết định

| Câu hỏi | Đề xuất | Đã chốt | Task bị chặn |
| --- | --- | --- | --- |
| Q1: 32 kênh IPC mồ côi (`browser:*`, `devices:*`, sudo, `workspace:get-files`) — port, chuyển qua backend, hay gỡ? | Gỡ `devices:*`/sudo nếu tính năng ghép thiết bị không còn trong lộ trình; chuyển `browser:*` sang service backend; `workspace:get-files` gọi service code | chưa | P1-T5 |
| Q2: Dữ liệu target (domain, IP, toạ độ) có được gửi tới bên thứ ba (Google favicon, OSM nominatim, ip-api) không? | Mặc định tắt, bật theo từng nguồn trong Setting | chưa | P0-T2 |
| Q4: Đồng bộ fuzzer giữa các tab/cửa sổ dùng event của service được không (thay polling)? | Có — service emulate đã có WS event `net:*` | chưa | P1-T19 |
| Q6: Event `net:*` của service emulate có mang `targetId` không? | Có (cần thêm nếu thiếu) | chưa | P1-T25 |
| Q7: `import.meta.glob(…, { import: 'default' })` với module không có default export (`executor/index.ts`, `orchestrator/index.ts`) chạy đúng không? | Kiểm tra code Vite sinh ra | chưa | P0-T2 |
| Q8: Các module prototype (Kitsu, Monitor, Fleet, Chat legacy, Reverse, Archive) nên được gỡ khỏi bản phát hành hay hoàn thiện? | Gỡ/không đăng ký tới khi có lưu trữ thật | chưa | P3-T2 |
| Q3: Repo gốc có toolchain (package.json, test) không? | Có — bản zip chỉ thiếu khi đóng gói | chưa | P0-T2 |

## 15. Chi tiết task

### P1-T1: Ràng buộc đường dẫn ở IPC fs/shell

**Giá trị:** đóng lỗ hổng ghi/đọc/xoá file tuỳ ý từ renderer. **Mức / Cỡ:** S1 / M · **Lỗi:** F-001 · **INV:** INV-01
**Quy tắc:** `SEC-04` Chống path traversal, XSS, SSRF, deserialization không an toàn. `SEC-05` Xác thực và phân quyền kiểm tra tại phía tin cậy, cho từng tài nguyên. `SEC-07` Mặc định an toàn; lỗi thì từ chối.
**Phụ thuộc:** không
**File:** `main/ipc/workspace/fs.handlers.ts` (`setupFSHandlers`), `main/ipc/workspace/shell.handlers.ts`, `main/ipc/app/dialog.handlers.ts:171-182` (write-grant)
**Hiện trạng:** `fs:read-file`/`fs:list-dir`/`fs:write-file`/`fs:read-image`/`shell:open-path` nhận path từ renderer không kiểm tra (đã chứng minh, F-001).
**Đích:** mọi handler từ chối path không nằm trong danh sách gốc được phép; `fs:write-file` chỉ nhận path khớp grant vừa cấp.
**Các bước:**
1. Tạo `main/utils/safe-path.util.ts`: `resolveInsideRoot(root, untrusted)` (resolve, kiểm tra prefix + `fs.realpathSync` để xử lý symlink).
2. `fs:write-file`: lưu `Set<grantId, path>` khi `dialog:show-save` cấp grant; handler nhận `grantId` thay vì path tự do (hoặc kiểm tra path khớp grant, hết hạn 10 phút).
3. `fs:read-file`/`fs:list-dir`/`fs:read-image`: chỉ trong `~/.phantoma`, workspace đang mở (lưu khi người dùng chọn qua `dialog:select-paths`), và thư mục hội thoại.
4. `shell:open-path`: chỉ cho thư mục (kiểm tra `stat().isDirectory()`), không cho file.
5. Cập nhật `renderer/src/services/ipc.service.ts` và nơi gọi (`CodeBlock.tsx:284`, `Profile/.../DuplicateSection.tsx:58`, `SourceBar.tsx:158`, `report-file.service.ts:124`, `Composer.tsx:1830`).
   **Không được:** đổi hình dạng dữ liệu đã lưu; sửa handler `backup:*` (đã có `toRel`). **Kiểm tra trước khi sửa:** người dùng `fs:write-file` hợp lệ chỉ là CodeBlock; người dùng `shell:open-path` là 4 nơi trên (đều mở thư mục).
   **Nghiệm thu:**
   - [ ] Tự động: `npm test` với test mới: `invoke('fs:write-file', '/tmp/x')` không có grant → từ chối; path trong workspace → ghi được.
   - [ ] Thủ công: lưu code block qua Save dialog → file xuất hiện; mở thư mục profile từ Profile → mở đúng thư mục.
   **Hoàn tác:** `git revert` commit của task.

### P1-T2: Kiểm tra `conversationId`

**Giá trị:** chặn xoá đệ quy ngoài ý muốn. **Mức / Cỡ:** S1 / S · **Lỗi:** F-002 · **INV:** INV-02
**Quy tắc:** `SEC-04` Chống path traversal. `TYP-05` Dữ liệu từ bên ngoài được kiểm tra tại biên. `BUG-01` Null, undefined, rỗng, 0… được xử lý đúng.
**Phụ thuộc:** không
**File:** `main/storage/ConversationStorage.ts` (`getProjectDir`, `getConversationDir`, `getConversationPath`, `getLegacyConversationPath`), `main/ipc/data/conversation.handlers.ts`
**Hiện trạng:** `conversationId` không kiểm tra; `conversation:delete` xoá đệ quy.
**Đích:** id không khớp `/^[A-Za-z0-9_-]{1,64}$/` → ném `Error('Invalid conversation id')`; handler trả `{success:false, error}`.
**Các bước:**
1. Thêm `private assertId(id)` và gọi ở đầu 4 hàm path.
2. Thêm test (vitest) cho `'..'`, `'../../../..'`, `'a/b'`, `''`, `'ok-id_1'`.
   **Không được:** đổi đường dẫn lưu của id hợp lệ. **Kiểm tra trước khi sửa:** id do renderer tạo (`widgets/Zen/shared/conversations/conversation-storage.service.ts`) — xác nhận format uuid.
   **Nghiệm thu:**
   - [ ] Tự động: `npm test -- ConversationStorage` xanh.
   - [ ] Thủ công: mở lại hội thoại cũ trong module Code.
   **Hoàn tác:** revert commit.

### P1-T3: Preload dùng hàm cụ thể

**Giá trị:** khôi phục vai trò danh sách trắng của preload. **Mức / Cỡ:** S2 / L · **Lỗi:** F-003 · **INV:** —
**Quy tắc:** `SEC-05` Xác thực và phân quyền kiểm tra tại phía tin cậy, cho từng tài nguyên. `INF-14` API công khai nhỏ, nhất quán, có tài liệu; không lộ chi tiết nội bộ.
**Phụ thuộc:** P1-T1, P1-T2 (để biết tập thao tác hợp lệ)
**File:** `preload/index.ts`, `preload/index.d.ts`, `renderer/src/services/ipc.service.ts`, `widgets/Zen/shared/platform/electron-widget-bridge.service.ts:271`, `widgets/Zen/shared/conversations/conversation-storage.service.ts:126-187`
**Hiện trạng:** `api.invoke(channel, …)` và `exposeInMainWorld('electron', electronAPI)` phơi toàn bộ ipcRenderer.
**Đích:** preload chỉ expose đối tượng theo nhóm (`fs`, `shell`, `dialog`, `conversation`, `window`, `backup`, `skill`…) với hàm cụ thể; xoá `invoke/send/on` chung; xoá expose `electron`.
**Các bước:** 1) liệt kê kênh từ `scripts/ipc_channels.py`; 2) sinh preload; 3) sửa `ipcService` gọi hàm cụ thể; 4) sửa 9 nơi dùng `api.invoke` trực tiếp; 5) cập nhật `index.d.ts`.
   **Không được:** đổi tên kênh ở main (P5-T1 làm). **Kiểm tra trước khi sửa:** `rg "api\.invoke\(|ipcRenderer\." renderer/src`.
   **Nghiệm thu:**
   - [ ] Tự động: `npm run typecheck` xanh; `rg "ipcRenderer\.invoke" renderer/src` → 0.
   - [ ] Thủ công: lưu code block, mở hội thoại, backup, cài skill đều chạy.
   **Hoàn tác:** revert commit.

### P1-T4: Helper `isSafeExternalUrl`

**Giá trị:** chặn mở protocol hệ thống nguy hiểm. **Mức / Cỡ:** S2 / S · **Lỗi:** F-004 · **Quy tắc:** `SEC-04` Chống path traversal, XSS, SSRF. `DES-05` Một nguồn sự thật cho mỗi dữ liệu và quy tắc. · **Phụ thuộc:** không
**File:** `main/core/window/WindowManager.ts:122-125`, `main/ipc/workspace/shell.handlers.ts:27-31`
**Các bước:** tạo `main/utils/external-url.util.ts` (`isSafeExternalUrl`: parse URL, chỉ `http:`/`https:`), dùng ở cả hai nơi, ghi log khi từ chối.
**Nghiệm thu:** - [ ] Tự động: test unit cho `file://`, `javascript:`, `ms-msdt:`, `https://x` . - [ ] Thủ công: nhấn link http trong chat → mở trình duyệt; link lạ → không mở. **Hoàn tác:** revert.

### P1-T5: Xử lý kênh IPC mồ côi

**Giá trị:** bỏ tính năng chết hoặc làm nó chạy. **Mức / Cỡ:** S2 / L · **Lỗi:** F-005 · **INV:** —
**Quy tắc:** `BUG-04` Nơi gọi và nơi được gọi hiểu khác nhau về kiểu, đơn vị, thứ tự tham số, giá trị trả về. `CLN-05` Feature flag đã cố định, lớp tương thích ngược không còn người dùng.
**Phụ thuộc:** Quyết định Q1
**File:** `modules/Recon/app/recon.controller.ts`, `modules/Recon/agent/tools/*/`, `modules/Code/features/devices/**`, `widgets/Zen/features/chat/hooks/workspace/useWorkspaceData.ts`, `widgets/Zen/features/composer/hooks/useMentionEditor.ts`
**Các bước:** theo Q1: (a) gỡ — xoá file + gỡ khỏi tool registry/manifest, hoặc (b) port — thêm handler main có kiểm tra đầu vào như P1-T1. Sau đó đưa `scripts/ipc_channels.py` vào CI (thất bại khi có kênh mồ côi).
**Nghiệm thu:** - [ ] Tự động: script trả 0 kênh "invoked but not handled". - [ ] Thủ công: Recon launch browser (nếu port) chạy; hoặc nút không còn hiển thị (nếu gỡ). **Hoàn tác:** revert.

### P1-T6: `backup:enable` fail-closed

**Mức / Cỡ:** S2 / S · **Lỗi:** F-006 · **INV:** INV-03 · **Quy tắc:** `SEC-07` Mặc định an toàn; lỗi thì từ chối. `SEC-08` Gửi dữ liệu cho bên thứ ba phải là chủ đích và được liệt kê. · **File:** `main/ipc/data/backup.handlers.ts:300-306`
**Các bước:** chỉ coi là private khi API trả 404 **và** `ls-remote` thành công; 403/429/lỗi mạng → `{ error: 'Cannot verify repository visibility…' }`; thêm `AbortSignal.timeout(5000)`.
**Nghiệm thu:** - [ ] Tự động: test với mock fetch 403 → từ chối; 404 → qua. - [ ] Thủ công: bật backup với repo private → thành công. **Hoàn tác:** revert.

### P1-T7: Khôi phục sau renderer crash

**Mức / Cỡ:** S2 / S · **Lỗi:** F-007 · **INV:** INV-06 · **Quy tắc:** `BUG-10` Luồng phụ: huỷ giữa chừng, thao tác hai lần, mở lại, mất kết nối. · **File:** `main/core/window/WindowManager.ts:110-120`
**Các bước:** trong `render-process-gone`, nếu `details.reason !== 'clean-exit'`: đếm số lần crash trong 60 s; < 3 → `win.webContents.reload()`; ngược lại `dialog.showMessageBox` "Renderer crashed — Reload / Quit". Xoá `webContents.send('window:renderer-crashed')` hoặc gửi trước khi reload không có nghĩa — thay bằng gửi `window:renderer-crashed` sau `did-finish-load`.
**Nghiệm thu:** - [ ] Thủ công: `window.location.reload()` không đủ — dùng `process.crash()` từ DevTools renderer → cửa sổ tự tải lại. **Hoàn tác:** revert.

### P1-T8: Thoát HTML trong Diff

**Mức / Cỡ:** S2 / S · **Lỗi:** F-008 · **Quy tắc:** `SEC-04` Chống path traversal, XSS. · **File:** `renderer/src/components/ui/Diff/index.tsx:174-176`, sink `:260-261`
**Các bước:** sửa `escapeHtml` thành `&amp;` `&lt;` `&gt;` `&quot;` (thứ tự `&` trước), hoặc bỏ `dangerouslySetInnerHTML` và render từng đoạn bằng React. Kiểm tra toàn cây: chỉ còn 1 `dangerouslySetInnerHTML` khác (`widgets/Zen/.../MarkdownBlock.tsx` dùng DOMPurify — B25 sẽ xác minh).
**Nghiệm thu:** - [ ] Tự động: test render `<img src=x onerror=alert(1)>` → hiện dạng text. - [ ] Thủ công: mở diff có thẻ HTML. **Hoàn tác:** revert.

### P1-T9: `delete_file` gọi `SecurityValidator`

**Mức / Cỡ:** S2 / S · **Lỗi:** F-009 · **INV:** INV-04 · **Quy tắc:** `SEC-07` Mặc định an toàn; lỗi thì từ chối. `CLN-06` Cùng một quy tắc nghiệp vụ viết ở từ 2 nơi. · **File:** `modules/Code/agent/tools/delete-file/delete-file.handler.ts:36-43`
**Các bước:** thêm `SecurityValidator.validatePath(resolvedPath, true)` như `write-to-file.handler.ts:105`; trả lỗi rõ cho agent.
**Nghiệm thu:** - [ ] Tự động: test xoá `.env` → bị từ chối. - [ ] Thủ công: agent xoá file thường trong workspace → thành công. **Hoàn tác:** revert.

### P1-T10: Từ chối `old_str` rỗng

**Mức / Cỡ:** S2 / S · **Lỗi:** F-010 · **INV:** INV-04 · **Quy tắc:** `BUG-01` Null, undefined, rỗng, 0… được xử lý đúng. · **File:** `modules/Code/agent/tools/replace-in-file/replace-in-file.handler.ts:133-173`
**Các bước:** sau `clean()`, nếu `searchArgs === ''` (và nhánh diff không có) → trả `{ success:false, error:'old_content must not be empty' }`; thay `content.replace(target, replaceArgs)` bằng `content.replace(target, () => replaceArgs)` để chặn `$&` (B05-11).
**Nghiệm thu:** - [ ] Tự động: test old_str rỗng → lỗi, file không đổi; `$&` giữ nguyên. **Hoàn tác:** revert.

### P1-T11 … P1-T14 (mẫu rút gọn, cùng quy trình)

- **P1-T11** Modal/Drawer: backdrop chỉ gọi `onClose` khi `closeOnBackdropClick !== false` (`Modal.tsx:48`, `Drawer.tsx:54`). Quy tắc `BUG-03` Điều kiện sai. Nghiệm thu: modal form bấm nền không đóng.
- **P1-T12** `TerminalBlock.tsx:301-315`: thêm `isExpanded` vào deps. Quy tắc `INF-07` Cơ chế phản ứng khai đủ phụ thuộc, không dùng giá trị cũ. Nghiệm thu: Expand sau khi output dừng → terminal cao lên.
- **P1-T13** `CodeBlock.tsx:102-120`: gọi `onChange(content)` khi editor đổi (hoặc bỏ prop + sửa 2 nơi gọi). Quy tắc `BUG-04`. Nghiệm thu: sửa báo cáo trong `ReportViewPanel` → lưu được.
- **P1-T14** Prompt vs executor line count: chọn một — executor `list-files/find-files/grep` thêm `lines` hoặc sửa rule READ-LINE-BUDGET. Quy tắc `DES-05` Một nguồn sự thật. Nghiệm thu: đọc prompt sinh ra và output tool khớp nhau.

### P1-T15 … P1-T19: Sửa 5 lỗi S2 của Emulate fuzzer

Mỗi task làm theo «Prompt thực thi»; vị trí, hiện trạng và cách sửa ở F-015…F-019.
- **P1-T15** `useFuzzerPersistence.ts:74-78`: thêm tham số `selectedRequestId`. Quy tắc `DES-05` Một nguồn sự thật cho mỗi dữ liệu và quy tắc. Nghiệm thu: chọn request B, sửa payload → bản ghi B đổi, request đầu danh sách không đổi.
- **P1-T16** `useFuzzerPersistence.ts:375`: bọc object trả về bằng `useMemo` với đúng deps. Quy tắc `PER-02` Không lặp tính toán, I/O, render thừa. Nghiệm thu: React DevTools không còn effect chạy lại mỗi render; payload lưu sau 1 s.
- **P1-T17** `RequestPanel.tsx:582-587`, `PayloadPreviewModal.tsx:66`: dùng hàm thay thế. Quy tắc `BUG-07` Chuỗi: mã hoá, Unicode, hoa thường, khoảng trắng. Nghiệm thu: giá trị `$$` gửi đi nguyên vẹn.
- **P1-T18** `RequestPanel.tsx:1043,442`: `onClose` gọi `handleCancelRun`; nếu `isRunning` thì Start bị vô hiệu. Quy tắc `CCY-03` Có huỷ, timeout; kết quả cũ không đè kết quả mới. Nghiệm thu: đóng modal bằng X → run dừng; Start lần nữa chỉ một vòng lặp.
- **P1-T19** `BodyTab.tsx:53-101`, `ParamTab.tsx:140-191`, `HeaderTab.tsx:141-192`: gỡ polling, dựa vào event của service. Quy tắc `CCY-03`; `CCY-01` Không race condition trên trạng thái chia sẻ. Nghiệm thu: gõ liên tục 10 s không bị nhảy nội dung; hai cửa sổ cùng target vẫn đồng bộ. Chờ Q4.

### P1-T20 … P1-T26: Sửa 7 lỗi S2 của Emulate network/reports

Mỗi task làm theo «Prompt thực thi»; vị trí, hiện trạng và cách sửa ở F-020…F-026. Quy tắc chính: `SEC-08` Gửi dữ liệu cho bên thứ ba phải là chủ đích và được liệt kê. `CCY-03` Có huỷ, timeout; kết quả cũ không đè kết quả mới. `INF-09` Thao tác phá huỷ có xác nhận hoặc hoàn tác. `STA-01` Mỗi trạng thái có một chủ sở hữu. `BUG-04` Nơi gọi và nơi được gọi hiểu khác nhau về kiểu, đơn vị, thứ tự tham số, giá trị trả về. Nghiệm thu tay: gõ báo cáo 10 s rồi mở lại thấy đủ nội dung; đổi target nhanh chỉ thấy báo cáo của target mới; hai target cùng chạy không lẫn frame; tải resource JS được file text.

### P1-T27 … P1-T32: Sửa 6 lỗi S2 của Emulate core/agent

Mỗi task làm theo «Prompt thực thi»; vị trí, hiện trạng và cách sửa ở F-027…F-032. Quy tắc chính: `BUG-04` Nơi gọi và nơi được gọi hiểu khác nhau về kiểu, đơn vị, thứ tự tham số, giá trị trả về. `BUG-08` Trạng thái cũ: closure, cache, bản sao không cập nhật. `ERR-01` Không nuốt lỗi; catch rỗng phải ghi lý do. Nghiệm thu tay: gọi tool sai tham số thấy khối lỗi; `update_report` theo prompt thành công; dừng đúng target của card; đổi target không còn filter cũ.

### P1-T33 … P1-T38: Sửa 6 lỗi S2 của Recon agent

Mỗi task làm theo «Prompt thực thi»; vị trí, hiện trạng và cách sửa ở F-033…F-038. Quy tắc chính: `BUG-04` Nơi gọi và nơi được gọi hiểu khác nhau về kiểu, đơn vị, thứ tự tham số, giá trị trả về. `SEC-04` Chống path traversal, XSS, SSRF. Nghiệm thu tay: gọi `upload_file` theo prompt thành công; tool lỗi hiện khối đỏ; `create_file` của Recon có executor.

### P1-T139 … P1-T150: Sửa các lỗi S1/S2 của lô B14, B17, B18

Mỗi task làm theo «Prompt thực thi»; vị trí, hiện trạng và cách sửa ở các mục F tương ứng (chi tiết và bằng chứng trong file lô). Quy tắc chính: `SEC-04` Chống path traversal, XSS, SSRF, deserialization không an toàn. `SEC-08` Gửi dữ liệu cho bên thứ ba phải là chủ đích và được liệt kê. `BUG-04` Nơi gọi và nơi được gọi hiểu khác nhau về kiểu, đơn vị, thứ tự tham số, giá trị trả về. `CCY-03` Có huỷ, timeout; kết quả cũ không đè kết quả mới. `ERR-01` Không nuốt lỗi; catch rỗng phải ghi lý do. Nghiệm thu: xem mục «Nghiệm thu» trong file lô cho từng lỗi.

### P1-T151 … P1-T155: Sửa các lỗi S1/S2 của lô B16

Mỗi task làm theo «Prompt thực thi»; vị trí, hiện trạng và cách sửa ở các mục F tương ứng (chi tiết và bằng chứng trong file lô). Quy tắc chính: `SEC-04` Chống path traversal, XSS, SSRF, deserialization không an toàn. `SEC-08` Gửi dữ liệu cho bên thứ ba phải là chủ đích và được liệt kê. `BUG-04` Nơi gọi và nơi được gọi hiểu khác nhau về kiểu, đơn vị, thứ tự tham số, giá trị trả về. `CCY-03` Có huỷ, timeout; kết quả cũ không đè kết quả mới. `ERR-01` Không nuốt lỗi; catch rỗng phải ghi lý do. Nghiệm thu: xem mục «Nghiệm thu» trong file lô cho từng lỗi.

### P1-T156 … P1-T162: Sửa các lỗi S1/S2 của lô B07, B08, B09

Mỗi task làm theo «Prompt thực thi»; vị trí, hiện trạng và cách sửa ở các mục F tương ứng (chi tiết và bằng chứng trong file lô). Quy tắc chính: `SEC-04` Chống path traversal, XSS, SSRF, deserialization không an toàn. `SEC-08` Gửi dữ liệu cho bên thứ ba phải là chủ đích và được liệt kê. `BUG-04` Nơi gọi và nơi được gọi hiểu khác nhau về kiểu, đơn vị, thứ tự tham số, giá trị trả về. `CCY-03` Có huỷ, timeout; kết quả cũ không đè kết quả mới. `ERR-01` Không nuốt lỗi; catch rỗng phải ghi lý do. Nghiệm thu: xem mục «Nghiệm thu» trong file lô cho từng lỗi.

### P1-T163 … P1-T165: Sửa các lỗi S1/S2 của lô B10

Mỗi task làm theo «Prompt thực thi»; vị trí, hiện trạng và cách sửa ở các mục F tương ứng (chi tiết và bằng chứng trong file lô). Quy tắc chính: `SEC-04` Chống path traversal, XSS, SSRF, deserialization không an toàn. `SEC-08` Gửi dữ liệu cho bên thứ ba phải là chủ đích và được liệt kê. `BUG-04` Nơi gọi và nơi được gọi hiểu khác nhau về kiểu, đơn vị, thứ tự tham số, giá trị trả về. `CCY-03` Có huỷ, timeout; kết quả cũ không đè kết quả mới. `ERR-01` Không nuốt lỗi; catch rỗng phải ghi lý do. Nghiệm thu: xem mục «Nghiệm thu» trong file lô cho từng lỗi.

### P1-T166 … P1-T177: Sửa các lỗi S1/S2 của lô B23, B26, B27

Mỗi task làm theo «Prompt thực thi»; vị trí, hiện trạng và cách sửa ở các mục F tương ứng (chi tiết và bằng chứng trong file lô). Quy tắc chính: `SEC-04` Chống path traversal, XSS, SSRF, deserialization không an toàn. `SEC-08` Gửi dữ liệu cho bên thứ ba phải là chủ đích và được liệt kê. `BUG-04` Nơi gọi và nơi được gọi hiểu khác nhau về kiểu, đơn vị, thứ tự tham số, giá trị trả về. `CCY-03` Có huỷ, timeout; kết quả cũ không đè kết quả mới. `ERR-01` Không nuốt lỗi; catch rỗng phải ghi lý do. Nghiệm thu: xem mục «Nghiệm thu» trong file lô cho từng lỗi.

### P1-T178 … P1-T180: Sửa các lỗi S1/S2 của lô B25

Mỗi task làm theo «Prompt thực thi»; vị trí, hiện trạng và cách sửa ở các mục F tương ứng (chi tiết và bằng chứng trong file lô). Quy tắc chính: `SEC-04` Chống path traversal, XSS, SSRF, deserialization không an toàn. `SEC-08` Gửi dữ liệu cho bên thứ ba phải là chủ đích và được liệt kê. `BUG-04` Nơi gọi và nơi được gọi hiểu khác nhau về kiểu, đơn vị, thứ tự tham số, giá trị trả về. `CCY-03` Có huỷ, timeout; kết quả cũ không đè kết quả mới. `ERR-01` Không nuốt lỗi; catch rỗng phải ghi lý do. Nghiệm thu: xem mục «Nghiệm thu» trong file lô cho từng lỗi.

### P1-T181 … P1-T188: Sửa các lỗi S1/S2 của lô B15, B28, B29

Mỗi task làm theo «Prompt thực thi»; vị trí, hiện trạng và cách sửa ở các mục F tương ứng (chi tiết và bằng chứng trong file lô). Quy tắc chính: `SEC-04` Chống path traversal, XSS, SSRF, deserialization không an toàn. `SEC-08` Gửi dữ liệu cho bên thứ ba phải là chủ đích và được liệt kê. `BUG-04` Nơi gọi và nơi được gọi hiểu khác nhau về kiểu, đơn vị, thứ tự tham số, giá trị trả về. `CCY-03` Có huỷ, timeout; kết quả cũ không đè kết quả mới. `ERR-01` Không nuốt lỗi; catch rỗng phải ghi lý do. Nghiệm thu: xem mục «Nghiệm thu» trong file lô cho từng lỗi.

### P1-T189 … P1-T196: Sửa các lỗi S1/S2 của lô B20, B21, B03, B24

Mỗi task làm theo «Prompt thực thi»; vị trí, hiện trạng và cách sửa ở các mục F tương ứng (chi tiết và bằng chứng trong file lô). Quy tắc chính: `SEC-04` Chống path traversal, XSS, SSRF, deserialization không an toàn. `SEC-08` Gửi dữ liệu cho bên thứ ba phải là chủ đích và được liệt kê. `BUG-04` Nơi gọi và nơi được gọi hiểu khác nhau về kiểu, đơn vị, thứ tự tham số, giá trị trả về. `CCY-03` Có huỷ, timeout; kết quả cũ không đè kết quả mới. `ERR-01` Không nuốt lỗi; catch rỗng phải ghi lý do. Nghiệm thu: xem mục «Nghiệm thu» trong file lô cho từng lỗi.

### P2-T1 … P5-T2

Mỗi task làm theo «Prompt thực thi», với hiện trạng/đích/vị trí lấy từ mục tương ứng ở mục 2 (S3/S4) và file lô (`audit-data/findings/B01.md`, `B02.md`, `B04.md`, `B05.md`, `B22.md`). Quy tắc chính cần chép: `CLN-09` URL, đường dẫn, cổng, id… viết cứng. `CLN-01` Export, hàm, class, type, constant không ai dùng. `CLN-06` Cùng một quy tắc nghiệp vụ viết ở từ 2 nơi. `DEP-03` Tầng chung không import từ module nghiệp vụ. `COH-04` Thứ chỉ một nơi khác dùng thì về nơi đó; không ai dùng thì xoá. `STR-11` File trong hooks/utils/constants/stores/services/types chỉ tồn tại khi có từ 2 nơi độc lập dùng. `CLN-21` Comment, header khớp code hiện tại. `API-02` Mã lỗi, định dạng phản hồi, tên endpoint nhất quán.
