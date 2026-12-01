# PLAN — Code Workload Migration to Code Server & FPS Optimization

> **Loại tài liệu:** Technical execution plan / Architecture migration plan  
> **Phạm vi:** Code Server + Code UI + Electron Main  
> **Trạng thái:** Planning only — không chỉnh sửa source trong giai đoạn lập kế hoạch  
> **Ngày audit:** 2026-11-30  
> **Nguồn audit:** `code-src-server.zip`, `Code-UI.zip`, `electron-main.zip`; đối chiếu cấu trúc và mức độ chi tiết theo mẫu `Kế hoạch Restructure + Clean Architecture — Emulate Backend`.

---

## 0. Quy ước đọc tài liệu và phạm vi

### 0.1. Cách ghi đường dẫn

Các đường dẫn trong tài liệu được ghi **tương đối với root của từng archive được cung cấp**:

- **[Server]**: root của `code-src-server.zip`.
- **[UI]**: root của `Code-UI.zip` (module Code UI, không phải toàn bộ renderer workspace).
- **[Main]**: root của `electron-main.zip`.
- **[Outside]**: file thuộc monorepo/package cha nhưng không có trong ba archive; cần mở và kiểm tra trong repository gốc trước khi thực thi.
- **[NEW]**: file dự kiến tạo mới.
- **[MODIFY]**: file hiện hữu dự kiến chỉnh sửa.
- **[REMOVE AFTER MIGRATION]**: chỉ được xóa sau khi hoàn tất kiểm tra callsite toàn monorepo.

Tên file đích trong cây kiến trúc là **đề xuất tổ chức**, không khẳng định file đó đã tồn tại.

### 0.2. Quy mô source đã quét

| Gói source | Số file | Tổng dòng ước tính | Phạm vi |
|---|---:|---:|---|
| Code Server | 127 | ~7.250 | API, Application, Domain, Infrastructure, Bootstrap, startup |
| Code UI | 471 | ~76.213 | React module, features, shared IPC/services, app layout |
| Electron Main | 49 | ~14.817 | IPC handlers, process/runtime, storage, server spawner |

Các archive được cung cấp không kèm đầy đủ `package.json`, lockfile, `tsconfig`, cấu hình build/packaging và test config của monorepo. Vì vậy, plan không giả định tên script build/test, phiên bản thư viện hoặc việc các native dependency đã được cài trong Code Server. Những điểm này phải được xác minh ở repository gốc trước các task có liên quan.

### 0.3. Mục tiêu chính

1. Đưa filesystem watcher, Git watcher/snapshot và phần điều phối dữ liệu file/Git ra khỏi Electron Main/Renderer.
2. Chuyển filesystem operation, Git operation và xử lý dữ liệu có thể thực hiện không cần DOM sang Code Server.
3. Chuyển Terminal PTY, Debug process/DAP runtime và Design compilation khỏi Electron Main sang runtime thuộc Code Server khi đáp ứng điều kiện đóng gói và bảo mật.
4. Giảm số lần gọi IPC/HTTP lặp, polling trùng, Git command trùng, directory scan tuần tự và cập nhật React state không cần thiết.
5. Làm Electron Main mỏng hơn, tập trung vào native OS/Electron integration.
6. Giữ Renderer tập trung vào DOM, React, editor buffer, terminal emulator và tương tác người dùng.
7. Không thay đổi API response, IPC semantics, event payload, thứ tự lifecycle hoặc dữ liệu lưu trữ nếu chưa có migration/compatibility task riêng.

### 0.4. Định nghĩa “chuyển hoàn toàn sang server”

Trong plan này, “chuyển sang server” nghĩa là chuyển **business logic, I/O, quản lý tài nguyên, tính toán dữ liệu và lifecycle của tác vụ** sang Code Server hoặc worker/process do Code Server quản lý. Renderer vẫn giữ UI/state cần thiết để hiển thị và tương tác.

Code Server hiện được khởi chạy trong Electron Utility Process thông qua `server-spawner.ts`; đây là backend local trên cùng máy, không phải dịch vụ cloud. Việc chuyển workload sang Code Server giúp tách event loop của Renderer và Electron Main, nhưng **không tự làm giảm tổng CPU/RAM của máy**. Với tác vụ CPU-bound, phải cân nhắc Worker Thread/subprocess và chỉ triển khai khi benchmark chứng minh cần thiết.

---

## 1. Tóm tắt hiện trạng và kết luận audit

### 1.1. Kết luận kiến trúc

Code Server đã có nền tảng Clean Architecture tương đối rõ:

- `api/` chứa Controller, Route, middleware và HTTP helper.
- `application/ports/` đã có các abstraction cho filesystem, Git command, process runner, path access và repositories.
- `application/services/fs/` đã có `FsQueryService`, `FsWriteService`, `ImageService`.
- `application/services/git/` đã có nhóm service Git tương đối đầy đủ.
- `infrastructure/filesystem/`, `infrastructure/git/`, `infrastructure/process/` đã có adapter cụ thể.
- `bootstrap/container.ts` đang đóng vai trò composition root.
- `api/http/sse.ts` đã có helper SSE cơ bản.

Do đó, **không cần tái cấu trúc toàn bộ Code Server theo một kiến trúc mới**. Hướng đúng là mở rộng cấu trúc hiện tại theo capability mới, bổ sung ports/adapters/services còn thiếu, củng cố lifecycle/DI và không tạo thêm abstraction nếu chưa có boundary có ý nghĩa.

### 1.2. Các điểm nóng có thể chuyển

| Mức | Workload hiện tại | Hiện trạng | Đích đề xuất |
|---|---|---|---|
| P0 | File Explorer directory watcher | Chokidar được khởi tạo trong Electron Main | Code Server `FileWatcherService` + Chokidar adapter + SSE |
| P0 | Git metadata watcher | Main theo dõi `.git` riêng và phát IPC | Gộp vào watcher subsystem ở Code Server |
| P0 | Git status/Explorer polling | Nhiều component Renderer tự poll | Một `GitSnapshotService` và scheduler theo repository |
| P0 | Git remote fetch/diff polling | `ScopeBlocks` tự fetch định kỳ | Backend scheduler/cache, Renderer subscribe snapshot |
| P0 | Replace All | Main đọc/ghi file đồng bộ | Application service + async filesystem adapter |
| P0 | Validate paths | Main kiểm tra path đồng bộ theo danh sách | Server batch validation có path-access policy |
| P1 | Initial project tree scan | `Code.tsx` đệ quy `listDir()` tuần tự | Tận dụng `/fs/tree` hiện có |
| P1 | Quick Open fuzzy ranking | Renderer score/sort danh sách file | API tìm kiếm xếp hạng ở server |
| P1 | Git Graph lane calculation | Renderer chạy `buildGraph()` trong `useMemo` | Git service/worker; chỉ chuyển phần tính dữ liệu |
| P1 | Advanced branch/worktree/sync | Main giữ Git IPC operation nâng cao | Git Application Service + API + SSE job progress |
| P1 | Terminal PTY/process inspection | Main spawn `node-pty`, poll process/port | Terminal runtime thuộc Code Server; WebSocket |
| P1 | Debug task/process/DAP bootstrap | Main đọc config, spawn task/adapter, mở TCP socket | Debug runtime thuộc Code Server; WebSocket DAP transport |
| P1 | Design CRUD/compile | Main storage đồng bộ + esbuild/PostCSS/Tailwind | Design service/compiler ở Code Server; Main giữ protocol bridge |

### 1.3. Các dữ kiện hiện trạng quan trọng

| Dữ kiện | Nhận định và hệ quả |
|---|---|
| Code Server chưa có watcher port/service/controller/route | Cần bổ sung boundary watcher từ đầu; không thể chỉ đổi IPC thành HTTP một cách máy móc |
| `api/http/sse.ts` đã tồn tại | Có thể mở rộng SSE hiện có; không cần tạo event transport thứ hai cho filesystem/Git |
| `/fs/tree` đã tồn tại | Initial tree scan nên chuyển sang endpoint này thay vì tạo endpoint trùng chức năng |
| `FsQueryService`/`FsWriteService` đã phụ thuộc filesystem port và `PathAccessPort` | Tận dụng boundary hiện có; không bypass path policy |
| `GitServices` và Git API đã khá đầy đủ | Mở rộng phần thiếu, không viết lại Git engine |
| `GitExplorerService.state()` đã tổng hợp một số Git state nhưng chưa có snapshot cache dùng chung | Bổ sung shared snapshot/singleflight/invalidation, tránh nhiều component gọi service độc lập |
| `bootstrap/container.ts` hiện chỉ trả `apiControllers` và `startupTasks` | Cần bổ sung resource lifecycle/dispose khi server bắt đầu sở hữu watcher, PTY, worker, WebSocket |
| `bootstrap/server.ts` shutdown hiện đóng HTTP/DB rồi `process.exit()` | Phải thay bằng shutdown có thứ tự, đợi tài nguyên đóng và không kill ngang PTY/watcher |
| `Code.tsx` scan project tree bằng `listDir()` đệ quy và tuần tự | Có thể giảm số request và thời gian hydration bằng `/fs/tree` |
| File watcher service ở Renderer có logic watch file nhưng không thấy lời gọi `watchFile()` trong archive | Trạng thái dormant/chưa dùng; cần kiểm tra monorepo trước khi chuyển/revive |
| Code Server chạy trong Utility Process | Server giữ quyền filesystem local; không cần đưa dữ liệu lên cloud |

### 1.4. Mục tiêu kiến trúc sau migration

- Renderer không tự tạo filesystem/Git watcher.
- Renderer không tự poll Git status/remote fetch theo từng component.
- Renderer không thực hiện bulk filesystem operation, recursive scan hoặc fuzzy ranking nặng.
- Electron Main không còn sở hữu Chokidar, `node-pty`, Git command nâng cao, Debug process/DAP socket hoặc Design compiler của Code module.
- Code Server là owner của lifecycle các resource trên; Controller chỉ là HTTP/WS adapter.
- SSE là kênh event cho filesystem/Git snapshot/job progress mức tần suất vừa.
- WebSocket là kênh hai chiều cho Terminal stream và DAP stream.
- IPC chỉ còn cho native Electron capability và các module khác chưa migrate.

---

## 2. Quy chuẩn kiến trúc áp dụng cho Code Server

### 2.1. Cấu trúc root chuẩn

Giữ nguyên các layer Code Server hiện có, chỉ thêm module khi có chức năng thực tế:

```text
code-server/
└── src/
    ├── main.ts
    ├── app.ts
    ├── bootstrap/
    │   ├── container.ts
    │   └── server.ts
    ├── config/
    ├── api/
    │   ├── controllers/
    │   │   ├── controller-set.ts
    │   │   ├── fs.controller.ts
    │   │   ├── fs-watch.controller.ts             [NEW]
    │   │   ├── git.controller.ts
    │   │   ├── terminal.controller.ts             [NEW]
    │   │   ├── debug.controller.ts                [NEW]
    │   │   └── design.controller.ts               [NEW]
    │   ├── routes/
    │   │   ├── routes.ts
    │   │   ├── fs.route.ts
    │   │   ├── fs-watch.route.ts                  [NEW, nếu tách route riêng]
    │   │   ├── git.route.ts
    │   │   ├── terminal.route.ts                  [NEW]
    │   │   ├── debug.route.ts                     [NEW]
    │   │   └── design.route.ts                    [NEW]
    │   ├── middleware/
    │   ├── contracts/
    │   ├── http/
    │   │   ├── envelope.ts
    │   │   ├── params.ts
    │   │   └── sse.ts                             [EXTEND]
    │   └── websocket/
    │       ├── terminal.gateway.ts                [NEW]
    │       └── debug.gateway.ts                   [NEW]
    ├── application/
    │   ├── errors/
    │   ├── models/
    │   ├── ports/
    │   │   ├── filesystem.port.ts
    │   │   ├── path-access.port.ts
    │   │   ├── filesystem-watcher.port.ts         [NEW]
    │   │   ├── terminal/pty.port.ts               [NEW]
    │   │   ├── design/design-storage.port.ts     [NEW]
    │   │   └── design/page-compiler.port.ts      [NEW]
    │   ├── services/
    │   │   ├── fs/
    │   │   │   ├── fs-query.service.ts
    │   │   │   ├── fs-write.service.ts
    │   │   │   ├── image.service.ts
    │   │   │   ├── file-watcher.service.ts        [NEW]
    │   │   │   ├── replace-all.service.ts        [NEW]
    │   │   │   └── quick-open.service.ts          [NEW]
    │   │   ├── git/
    │   │   │   ├── git-snapshot.service.ts        [NEW]
    │   │   │   ├── git-refresh-scheduler.service.ts [NEW]
    │   │   │   ├── git-worktree.service.ts        [NEW nếu chưa có use case tương ứng]
    │   │   │   ├── git-branch-sync.service.ts     [NEW]
    │   │   │   └── git-graph.service.ts            [NEW, nếu benchmark xác nhận]
    │   │   ├── terminal/                          [NEW]
    │   │   ├── debug/                             [NEW]
    │   │   └── design/                            [NEW]
    │   ├── validation/
    │   └── ... existing services
    ├── domain/
    │   ├── group/
    │   ├── project/
    │   ├── scope/
    │   ├── session/
    │   ├── task/
    │   └── workflow/
    ├── infrastructure/
    │   ├── filesystem/
    │   │   ├── ... existing adapters
    │   │   └── chokidar-watcher.adapter.ts        [NEW]
    │   ├── git/
    │   │   ├── ... existing adapters
    │   │   └── git-metadata-watcher.adapter.ts    [NEW nếu cần adapter riêng]
    │   ├── process/
    │   │   ├── process-runner.ts
    │   │   ├── node-pty.adapter.ts                [NEW]
    │   │   └── process-inspector.adapter.ts       [NEW]
    │   ├── debug/                                 [NEW]
    │   │   ├── js-debug.adapter.ts
    │   │   └── dap-socket.adapter.ts
    │   ├── design/                                [NEW]
    │   │   ├── design-file-storage.adapter.ts
    │   │   └── esbuild-page-compiler.adapter.ts
    │   ├── workers/                               [OPTIONAL]
    │   ├── persistence/
    │   └── ... existing adapters
    ├── startup/
    ├── types/
    └── utils/
```

**Lưu ý về cây đích:**

- Không tạo các folder `terminal/`, `debug/`, `design/`, `workers/` nếu implementation thực tế chưa cần đến chúng.
- Không tạo một abstraction port chỉ để bọc một function thuần hoặc pass-through.
- `GitGraphService` và worker pool chỉ triển khai nếu profiling chứng minh lane computation gây long task hoặc ảnh hưởng event loop server.
- Có thể gom `fs-watch` route vào `fs.route.ts` nếu số endpoint còn ít; không bắt buộc tách file chỉ vì tên capability.
- Không tái cấu trúc tất cả `domain/`, `types/`, `constants.ts` trong cùng migration. Mục tiêu hiện tại là chuyển workload và củng cố boundary cần thiết.

### 2.2. Dependency direction

```text
Electron Main
  ├── Electron native APIs (dialog, shell, window, session, protocol)
  └── Code Server lifecycle / native protocol bridge
                 │
                 ▼
Code Server process (UtilityProcess)
  main.ts
    └── bootstrap/server.ts
          ├── bootstrap/container.ts ───────► Infrastructure adapters
          │                                      │ implements
          │                                      ▼
          │                                application/ports
          │                                      ▲
          │                                      │ used by
          │                                application/services ─────► domain
          │                                      ▲
          └── app.ts ─► api/routes ─► api/controllers
                             │                 │
                             ├── HTTP/SSE      └── application use cases
                             └── WebSocket gateways

Renderer
  ├── React/DOM/editor/terminal emulator/design canvas
  ├── Code API client (HTTP + SSE + WebSocket)
  └── Native IPC chỉ cho thao tác cần Electron/OS
```

Quy tắc dependency:

1. `main.ts` chỉ khởi động server; không tự wire service.
2. `bootstrap/container.ts` là composition root duy nhất được phép biết Application và concrete Infrastructure cùng lúc.
3. `app.ts` và `api/routes/` nhận controller/gateway qua composition; không tự import concrete adapter/singleton.
4. Application chỉ phụ thuộc Domain và `application/ports`; không import Express, chokidar, `fs`, `child_process`, `node-pty`, esbuild, WebSocket implementation.
5. Infrastructure implement port; không import Controller/Route/Renderer.
6. API Controller nhận request, validate transport input, gọi use case và map output/status; không chứa thuật toán nghiệp vụ, không trực tiếp gọi filesystem/Git/process adapter.
7. Stateful adapter phải có owner rõ ràng và lifecycle `start/stop/dispose` được Container quản lý.
8. Renderer không sở hữu lifecycle watcher, Git scheduler, PTY process, Debug adapter process hay compiler.
9. Không chuyển logic phụ thuộc `document`, DOM geometry, React lifecycle, `ResizeObserver`, `MutationObserver` layout hoặc `requestAnimationFrame` sang Server.

### 2.3. Phân công transport

| Kênh | Dùng cho | Không dùng cho |
|---|---|---|
| HTTP request/response | Filesystem read/write/tree, Git command, Search, Design CRUD, task start/stop, terminal session lifecycle | Truyền từng ký tự terminal hoặc stream DAP liên tục |
| SSE | Filesystem event batch, Git snapshot update, operation progress/log mức vừa, watcher notification | Truyền luồng terminal hai chiều |
| WebSocket | Terminal input/output/resize/exit; DAP session request/response/notification nếu cần transport hai chiều | CRUD đơn giản có thể dùng HTTP |
| Electron IPC | Native dialog, open path/external, BrowserWindow, native session, Electron protocol, OS integration chưa chuyển | Git status, directory watcher, bulk file write, PTY lifecycle sau migration |

**Auth transport:** API hiện có Bearer token middleware. `EventSource` trình duyệt không hỗ trợ custom Authorization header theo cách thông thường; ưu tiên SSE qua `fetch` streaming dùng chung auth header với Code API client. Nếu cần WebSocket ticket, tạo ticket ngắn hạn dùng một lần qua API đã xác thực. Không đưa long-lived API token vào query string.

### 2.4. Resource lifecycle chuẩn

Mọi resource mới phải tuân theo lifecycle:

```text
createContainer()
  ├── create adapters
  ├── create application services
  ├── create controllers / gateways
  └── return { apiControllers, gateways, startupTasks, dispose }

startServer()
  ├── config + database
  ├── createContainer
  ├── create HTTP server + attach WebSocket upgrade handlers
  ├── start listening
  └── run startup tasks / start runtime schedulers when ready

SIGINT / SIGTERM
  ├── stop accepting new requests
  ├── close SSE/WS subscriptions
  ├── stop schedulers and watchers
  ├── terminate or detach active terminal/debug sessions by policy
  ├── dispose workers and child processes
  ├── close HTTP server
  ├── close database
  └── exit only after bounded graceful shutdown / timeout policy
```

Không được kill server hoặc process tree trước khi gọi `dispose()`. Với terminal session, cần quyết định rõ session có bị kết thúc khi Code Server dừng hay có cơ chế reattach; không được để PTY orphan.

---

## 3. Hiện trạng theo module và file liên quan

### 3.1. Code Server — file owner hiện có

| Module | File chính [Server] | Hiện trạng |
|---|---|---|
| Composition | `bootstrap/container.ts`, `bootstrap/server.ts`, `app.ts`, `main.ts` | Đã có Container và Express bootstrap; Container chưa expose dispose; shutdown chưa chờ đầy đủ resource |
| Filesystem API | `api/controllers/fs.controller.ts`, `api/routes/fs.route.ts`, `application/services/fs/fs-query.service.ts`, `fs-write.service.ts`, `image.service.ts` | Đã có tree/read/write/find/grep/stat/copy/rename/delete/image APIs |
| Filesystem ports | `application/ports/filesystem.port.ts`, `file-access.port.ts`, `path-access.port.ts` | Có abstraction filesystem và path security |
| Filesystem adapters | `infrastructure/filesystem/fs-query.adapter.ts`, `fs-write.adapter.ts`, `node-file.adapter.ts`, `project-path-access.adapter.ts`, `project-storage.adapter.ts` | Có async filesystem adapter và path authorization |
| Git API | `api/controllers/git.controller.ts`, `api/routes/git.route.ts` | Có nhiều Git endpoint |
| Git Application | `application/services/git/*`, `application/models/git-status.types.ts` | Có status/explorer/history/diff/branch/remote/write services; chưa có shared snapshot scheduler |
| Git Infrastructure | `infrastructure/git/git-command.adapter.ts`, `git-runner.ts`, `git-branch.adapter.ts` | Có Git CLI adapter |
| Search | `api/controllers/search.controller.ts`, `api/routes/search.route.ts`, `application/services/search/search.service.ts` | Đã có server-side grep/stream/cancel qua SSE |
| Process | `application/ports/process-runner.port.ts`, `infrastructure/process/process-runner.ts` | Có spawn/process runner cơ bản, chưa có PTY abstraction |
| SSE | `api/http/sse.ts` | Helper cơ bản, cần bổ sung lifecycle/backpressure/cleanup phù hợp |
| Validation | `application/validation/validation.ts` | Có thể tái sử dụng cho input API mới |

### 3.2. Code UI — file chính bị ảnh hưởng

| Capability | File [UI] | Vai trò hiện tại |
|---|---|---|
| Initial tree | `Code.tsx` | `scanDirectory()` gọi `codeApi.fs.listDir()` đệ quy, tuần tự, giới hạn depth 8 |
| File Explorer | `features/file-explorer/components/FileExplorer.tsx` | Đăng ký watch directory, debounce event và invalidate tree/cache |
| Footer Git | `app/layout/FooterBar.tsx` | Tự load Git state, poll và đăng ký directory/index watcher |
| Scope remote Git | `features/file-explorer/components/ScopeBlocks.tsx` | Fetch remote theo chu kỳ, sau đó lấy remote diff |
| File status hook | `features/workspace/hooks/useGitFileStatus.ts` | Poll `git.status()` mỗi 15 giây, parse trạng thái ở Renderer |
| Quick Open | `features/workspace/components/modals/QuickOpenModal.tsx` | Lấy list project files, tự fuzzy score/sort kết quả |
| Git Graph | `features/git/hooks/useGitGraph.ts`, `features/git/utils/graph.util.ts` | Gọi `buildGraph()` trong `useMemo` |
| Git advanced UI | `features/git/components/GitView.tsx`, `features/git/components/modals/CreateBranchModal.tsx`, `SyncBranchModal.tsx`, `SyncFileDiffModal.tsx`, `SyncBranch/SyncDiffPanel.tsx` | Gọi Git IPC cho branch/worktree/sync và progress |
| Branch actions | `features/projects/hooks/useBranchActions.ts` | Dùng Git IPC cho thao tác branch |
| Scope transfer | `features/file-explorer/components/modals/ScopeTransferModal.tsx` | Dùng Git IPC |
| Bulk Replace | `features/search/components/Search.tsx` | Gọi `fsIpc.replaceAll()` |
| Path validation | `features/projects/components/ProjectPanel/ProjectPanel.tsx` | Gọi `fsIpc.validatePaths()` |
| Editor file state | `app/layout/ContentPanel.tsx`, `shared/services/file-watcher.service.ts` | Nhận external file change và cập nhật nội dung/mtime; phải giữ dirty-buffer conflict behavior |
| Watch IPC | `shared/ipc/watch.ipc.ts` | Wrapper cho watcher IPC |
| Filesystem IPC | `shared/ipc/fs.ipc.ts` | Wrapper cho save-as/replace-all/path validation và OS-related calls |
| Git IPC | `shared/ipc/git.ipc.ts` | Wrapper cho Git Main handlers |
| Terminal | `features/workspace/components/Terminal.tsx`, `WorkspaceViews.tsx` | xterm UI và gọi terminal IPC |
| Debug | `features/debug/components/Debug.tsx`, `features/debug/stores/debug.store.ts` | UI, config interaction và DAP client state |
| Design | `features/design/stores/design.store.ts`, `features/design/components/DesignCard.tsx` | CRUD UI và mở `phantoma-design://` page |
| Agent terminal consumer | `agent/tools/run-command/run-command.handler.ts`, `run-command.executor.ts`, `index.ts` | Dùng terminal IPC để chạy command |
| Module registration | `code.module.ts` | Khởi tạo service/module; cần rà lifecycle và cleanup |

### 3.3. Electron Main — file owner hiện có

| File [Main] | Hiện trạng | Phần chuyển đi |
|---|---|---|
| `ipc/fs.handlers.ts` | Directory/file Chokidar, sync Replace All, sync validate paths, các handler fs/shell/cert | Watcher, Replace All, validation sang Server; giữ shell/cert/native operation cần thiết |
| `ipc/git.handlers.ts` | Git IPC handler rất lớn (~2.589 dòng), gồm branch/worktree/sync nâng cao và nhiều Git command | Git operation thuộc Code sang Git Application/API; rà soát consumer ngoài Code trước khi xóa |
| `ipc/terminal.handlers.ts` | `node-pty`, active PTY Map, process/port polling mỗi 2 giây, history | PTY/session/process inspection/history sang Terminal Runtime |
| `ipc/debug.handlers.ts` | launch/tasks config, spawn process, JS debug adapter, TCP/DAP socket | Runtime bootstrap/process/socket sang Debug Runtime |
| `ipc/design.handlers.ts` | esbuild, PostCSS, Tailwind, compile page, protocol | Compile/CRUD sang Server; Main giữ protocol registration/bridge |
| `storage/DesignStorage.ts` | Design filesystem persistence với sync I/O | Design Storage Adapter ở Server, cần giữ format và data path compatibility |
| `services/server-spawner.ts` | Khởi chạy Code Server bằng Utility Process | Giữ; bổ sung handshake/shutdown nếu cần |
| `ipc/index.ts`, `index.ts` | Đăng ký toàn bộ IPC handler | Gỡ đăng ký handler đã migrate sau kiểm tra callsite |

### 3.4. Mức độ ưu tiên và phạm vi owner

| Nhóm | Owner đích | Lý do |
|---|---|---|
| File + Git watcher | Code Server | Cùng owner filesystem/repository state, cần snapshot/invalidation thống nhất |
| Replace All + validate paths | Code Server | Là filesystem operation, cần async + path policy |
| Tree + Quick Open | Code Server | Dữ liệu file nằm ở server, tránh Renderer scan/score toàn bộ |
| Git snapshot + branch/worktree/sync | Code Server | Code Server đã sở hữu Git services và Git command adapter |
| Terminal PTY | Terminal Runtime do Code Server quản lý | Process/PTY là backend runtime; cần WS hai chiều |
| Debug process/DAP adapter | Debug Runtime do Code Server quản lý | Process/adapter/socket/config I/O là backend runtime |
| Design CRUD/compile | Design Application + Infrastructure | File storage và compiler không phụ thuộc DOM |
| React, Monaco, xterm, canvas, DOM geometry | Renderer | Phụ thuộc DOM, input, viewport và UI state |
| Native Dialog, BrowserWindow, shell, WebContentsView, Electron session/protocol | Electron Main | Phụ thuộc Electron API/OS |

---

## 4. Kiến trúc API và event đề xuất

### 4.1. Filesystem Watcher API

API đề xuất; tên/path cuối cùng phải thống nhất với style hiện tại của `fs.route.ts` và Code API client:

| Method | Route đề xuất | Mục đích |
|---|---|---|
| POST | `/fs/watch` | Đăng ký watch root đã được cấp quyền |
| DELETE | `/fs/watch` | Hủy subscription/watch reference |
| GET | `/fs/events` | SSE stream filesystem + watcher events, hoặc endpoint stream riêng |

Có thể thay `POST/DELETE` bằng session token/subscription endpoint nếu cần nhiều client subscribe cùng root. Tránh dựa vào `sender` Electron WebContents như implementation Main hiện tại.

Event contract đề xuất:

```ts
interface FileSystemChangeEvent {
  root: string;
  sequence: number;
  changedDirectories: string[];
  changedPaths: string[];
  removedPaths: string[];
  reason: 'filesystem' | 'git-index' | 'git-head' | 'initial-sync';
  occurredAt: number;
}
```

Không bắt buộc gửi toàn bộ path list nếu quá lớn. Có thể gửi `overflow: true`/`rescanRequired: true` để Renderer refresh đúng subtree. Event payload phải giới hạn kích thước; không gửi nội dung file qua watcher event.

### 4.2. Git Snapshot API/Event

API đề xuất:

- `GET /git/snapshot?root=...`: trả read model dùng chung cho FooterBar/File Explorer/status hooks.
- `GET /git/events`: SSE Git snapshot changes hoặc hợp nhất vào `/fs/events` nếu owner và lifecycle hợp lý.
- Giữ nguyên `/git/status`, `/git/explorer-state`, `/git/remote-diff` trong giai đoạn tương thích; chuyển UI theo từng consumer rồi mới xem xét deprecate.

Snapshot cần được thiết kế theo nhu cầu consumer thực tế, tối thiểu xem xét:

- repo root/canonical root;
- branch, upstream và repository state;
- file status map hoặc danh sách trạng thái dạng normalized;
- staged/unstaged/committed summary;
- diff stats;
- remote ahead/behind/diff summary;
- ignored paths/explorer state nếu đang được tiêu thụ;
- `generatedAt`, `revision`/`sequence` để renderer loại event cũ.

Không tự tiện thay shape `GitStatusService.status()` hoặc `GitExplorerService.state()` đang public. Có thể tạo snapshot DTO mới rồi adapter từ response cũ, migrate UI sau.

### 4.3. Terminal API + WebSocket

HTTP:

- `POST /terminal/sessions` — tạo phiên PTY.
- `POST /terminal/sessions/:id/resize` — resize PTY.
- `DELETE /terminal/sessions/:id` — kết thúc session.
- `GET /terminal/history/:panelId` — đọc history.
- `PUT /terminal/history/:panelId` — lưu history.
- `DELETE /terminal/history/:panelId` — xóa history.
- `POST /terminal/sessions/:id/foreground/kill` — kill foreground process nếu giữ capability hiện tại.

WebSocket:

- `/terminal/stream` — xác thực bằng short-lived ticket/session token.
- Client → server: `input`, `resize`, `signal`.
- Server → client: `output`, `exit`, `process-info`, `error`.

Không gửi từng input byte bằng HTTP. Cần backpressure, message size limit, heartbeat và cleanup khi socket close.

### 4.4. Debug API + WebSocket

HTTP:

- Đọc/validate launch config.
- Đọc/resolve tasks và `preLaunchTask`.
- Tạo config mặc định nếu người dùng yêu cầu.
- Start/stop debug session, start/stop task, launch/stop adapter.

WebSocket:

- `/debug/sessions/:id/stream` hoặc gateway chung cho DAP.
- Chuyển DAP payload/notification hai chiều.

Không đưa DAP message qua SSE vì DAP cần kênh hai chiều có thứ tự và độ trễ thấp. DAP client state, breakpoint state, call stack/variables UI vẫn thuộc Renderer nếu hiện tại `debug.store.ts` đang sở hữu.

### 4.5. Design API

API đề xuất:

- `GET /designs?project=...`
- `POST /designs`
- `GET /designs/:id`
- `PUT /designs/:id`
- `DELETE /designs/:id`
- `GET /designs/:id/render/*pagePath` hoặc render endpoint có path validation rõ ràng.

Response phải tương thích với `design.store.ts` và `DesignCard.tsx` trước migration. Không đổi file format/meta schema trong cùng phase chuyển storage/compiler.

---

## 5. Kế hoạch triển khai theo Phase

> Thứ tự khuyến nghị: Phase 0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10. Có thể chia nhánh công việc nhưng phải giữ dependency order. Mỗi Phase cần build/test/smoke riêng; không gom tất cả thay đổi vào một commit lớn.

## Phase 0 — Repository-wide audit, baseline và contract freeze

**Mục tiêu:** xác minh đủ callsite, package dependency, API contract, data ownership và số đo ban đầu trước khi di chuyển. Phase này chủ yếu audit, chưa thay đổi hành vi.

### Task 0.1 — Xác minh phạm vi monorepo và package boundary

- **File liên quan:**
  - [Server] `main.ts`, `app.ts`, `bootstrap/container.ts`, `bootstrap/server.ts`.
  - [Main] `index.ts`, `ipc/index.ts`, `services/server-spawner.ts`.
  - [Outside] package manifests, lockfile, TypeScript/build config, renderer API package, preload bridge, Electron builder/packaging config.
- **Công việc:**
  1. Xác định chính xác package root của Code Server, Electron Main và Renderer.
  2. Xác minh Code Server được build/packaged cùng `chokidar`, `node-pty`, `ws`, esbuild/PostCSS/Tailwind hay chưa.
  3. Xác định `node-pty` native module có thể load trong Utility Process hiện tại với ABI/runtime/packaging đang dùng không.
  4. Xác minh Code API client đặt ở đâu, cách lấy base URL/token và auth interceptor.
  5. Tìm tất cả importer của các IPC channel sẽ bị migrate ngoài Code module.
- **Acceptance:** có dependency matrix và danh sách external callsites; không thêm package mới dựa trên giả định.

### Task 0.2 — Lập callsite inventory toàn repo

- **File liên quan:**
  - [UI] tất cả file trong mục 3.2.
  - [Main] `ipc/fs.handlers.ts`, `ipc/git.handlers.ts`, `ipc/terminal.handlers.ts`, `ipc/debug.handlers.ts`, `ipc/design.handlers.ts`, `storage/DesignStorage.ts`.
  - [Outside] preload API, các module khác, test, docs.
- **Công việc:**
  1. Grep channel `fs:watch-dir`, `fs:unwatch-dir`, `fs:watch-file`, `fs:unwatch-file`, `fs:replace-all`, `fs:validate-paths`.
  2. Grep các channel Git `git:*`, đặc biệt branch/worktree/sync/progress.
  3. Grep terminal/debug/design IPC API và các event listener.
  4. Phân loại consumer theo Code module, module dùng chung và external consumer.
  5. Đánh dấu channel nào được giữ tạm compatibility, channel nào có thể xóa sau migration.
- **Acceptance:** không xóa handler chỉ dựa vào việc archive Code UI không còn gọi; phải có kết quả search toàn monorepo.

### Task 0.3 — Freeze contract và lập test fixture

- **File liên quan:**
  - [Server] `api/contracts/filesystem.types.ts`, `application/models/filesystem.types.ts`, `application/models/git-status.types.ts`, `api/http/envelope.ts`.
  - [UI] `shared/ipc/*.ipc.ts`, các consumer UI tương ứng.
  - [Main] các IPC handlers tương ứng.
- **Công việc:**
  1. Lưu lại request/response shape hiện tại cho từng operation.
  2. Ghi nhận event name, payload, debounce window, lifecycle và error semantics.
  3. Tạo fixture project có `.git` dạng directory và worktree có `.git` dạng file trỏ tới gitdir.
  4. Tạo fixture cho dirty editor buffer, file rename/delete, Git index update, symlink/permission/path-sensitive files.
  5. Ghi nhận đường dẫn và format dữ liệu Design/Terminal history hiện có.
- **Acceptance:** có compatibility matrix trước khi sửa; không có thay đổi contract ngầm.

### Task 0.4 — Đo performance baseline

- **File liên quan:**
  - [UI] `Code.tsx`, `FileExplorer.tsx`, `FooterBar.tsx`, `ScopeBlocks.tsx`, `useGitFileStatus.ts`, `QuickOpenModal.tsx`, `Terminal.tsx`.
  - [Main] các handler watcher/Git/Terminal/Debug/Design.
  - [Server] `bootstrap/server.ts`, filesystem/Git service.
- **Công việc:**
  1. Lấy baseline FPS/frame time khi mở project nhỏ, trung bình và lớn.
  2. Ghi Main/Renderer/Code Server CPU, memory, event-loop delay nếu có instrument phù hợp.
  3. Đo thời gian tree hydration, số request `listDir`, số Git command trong 60 giây idle.
  4. Đo số watcher trên một project và số event/batch khi đổi nhiều file.
  5. Đo Quick Open query latency và thời gian `buildGraph()` với history lớn.
  6. Đo PTY process polling và Design compile latency riêng.
- **Acceptance:** có report baseline và dataset tái lập. Không dùng số FPS giả định trong tiêu chí DoD.

---

## Phase 1 — Server lifecycle, event infrastructure và File Watcher Service

**Mục tiêu:** đưa quyền sở hữu watcher sang Code Server, có lifecycle rõ ràng, path authorization và event stream dùng được cho File Explorer/Git/Debug. Đây là Phase ưu tiên cao nhất.

### Task 1.1 — Mở rộng Container lifecycle

- **File liên quan:**
  - [Server] `bootstrap/container.ts`, `bootstrap/server.ts`, `api/controllers/controller-set.ts`.
- **Công việc:**
  1. Mở rộng contract `Container` để chứa các runtime resource có state và hàm `dispose()`.
  2. Tách `startupTasks` khỏi resource dispose; không đặt logic start/stop watcher trong Controller.
  3. Quy định service nào eager-start, service nào start on-demand theo subscription.
  4. Đảm bảo dispose có tính idempotent và xử lý lỗi từng resource để một adapter lỗi không bỏ qua cleanup các adapter còn lại.
- **Acceptance:** có thể gọi dispose nhiều lần mà không throw ngoài kiểm soát; unit test lifecycle.

### Task 1.2 — Thiết kế filesystem watcher port

- **File liên quan:**
  - [Server] [NEW] `application/ports/filesystem-watcher.port.ts`.
  - [Server] [NEW] `application/models/filesystem-event.types.ts` hoặc event contract ở `api/contracts/` theo owner.
- **Công việc:**
  1. Định nghĩa contract watch/unwatch/dispose độc lập Chokidar.
  2. Hỗ trợ directory root, ignore patterns, depth, initial event policy và event normalization.
  3. Định nghĩa event types: add/change/unlink/addDir/unlinkDir, Git index/HEAD/ref update, overflow/rescan required.
  4. Không để `chokidar.FSWatcher` lọt ra Application/API contract.
  5. Hỗ trợ nhiều subscriber cho cùng canonical root với reference counting; mỗi subscriber có id riêng, không gắn watcher vào `WebContents`.
- **Acceptance:** Application có thể test watcher service bằng fake port mà không load chokidar.

### Task 1.3 — Implement Chokidar adapter

- **File liên quan:**
  - [Server] [NEW] `infrastructure/filesystem/chokidar-watcher.adapter.ts`.
  - [Server] `infrastructure/filesystem/project-path-access.adapter.ts`, `infrastructure/filesystem/fs-query.adapter.ts`.
  - [Outside] Code Server dependency manifest/packaging.
- **Công việc:**
  1. Di chuyển watcher behavior từ [Main] `ipc/fs.handlers.ts` sang adapter.
  2. Giữ ignore rules hiện tại: `.git`/`node_modules` và `log.log` theo yêu cầu product; kiểm tra kỹ pattern hiện tại để không bỏ lọt file cần xem.
  3. Xử lý project `.git` directory và worktree `.git` file có `gitdir:`; resolve đường dẫn tương đối với file worktree.
  4. Theo dõi Git metadata theo strategy rõ ràng; không recursive-watch toàn bộ common Git object store nếu không cần.
  5. Normalize path theo platform; chống duplicate event; xử lý root rename/delete.
  6. Cấu hình `awaitWriteFinish`/stability threshold chỉ sau benchmark; không bật một cách mặc định nếu gây tăng độ trễ save.
  7. Bảo đảm watcher close khi root không còn subscriber hoặc server shutdown.
- **Acceptance:** watcher adapter chạy trong Code Server process; không cần Electron API; test `.git` directory và worktree `.git` file.

### Task 1.4 — Implement FileWatcherService và Event Aggregator

- **File liên quan:**
  - [Server] [NEW] `application/services/fs/file-watcher.service.ts`.
  - [Server] [NEW] `application/models/filesystem-event.types.ts`.
  - [Server] `application/ports/path-access.port.ts`, `application/ports/filesystem-watcher.port.ts`.
- **Công việc:**
  1. Chỉ cho watch root đã được PathAccessPort xác nhận là project/worktree hợp lệ.
  2. Tạo subscription registry theo `(client/session, canonicalRoot)`.
  3. Reference-count watcher theo root; một root chỉ có một directory watcher shared trong cùng server process.
  4. Batch events theo root bằng debounce/maxWait; dedupe changed path và parent directory.
  5. Gộp Git index/HEAD/ref event thành invalidation reason có semantics riêng.
  6. Khi vượt giới hạn event/batch, phát `rescanRequired` thay vì tạo payload khổng lồ.
  7. Có TTL cleanup cho subscription mất kết nối và cleanup khi client ngắt SSE.
- **Acceptance:** 1 root chỉ tạo 1 watcher vật lý; burst 100+ event được gom; không leak watcher khi client đóng stream.

### Task 1.5 — Tích hợp SSE và endpoint watcher

- **File liên quan:**
  - [Server] `api/http/sse.ts`, [MODIFY] `api/controllers/controller-set.ts`, [NEW] `api/controllers/fs-watch.controller.ts`, `api/routes/fs.route.ts` hoặc [NEW] `api/routes/fs-watch.route.ts`, `api/routes/routes.ts`, `app.ts`.
- **Công việc:**
  1. Nâng `openSse()` để hỗ trợ event id/sequence nếu cần, heartbeat, client disconnect cleanup và safe close.
  2. Xử lý `res.write()` false/backpressure; giới hạn queue và coalesce event khi client đọc chậm.
  3. Đảm bảo SSE route chạy sau auth middleware hoặc xác thực ticket đúng cách.
  4. Không dùng query token sống lâu.
  5. Controller chỉ xác thực root/subscription và mở stream; Application sở hữu watcher lifecycle.
  6. Cho phép reconnect và yêu cầu full rescan nếu client mất sequence/event.
- **Acceptance:** client disconnect đóng subscription; event stream có auth; không giữ watcher vô hạn khi tab/project đóng.

### Task 1.6 — Wire watcher vào Container và shutdown

- **File liên quan:**
  - [Server] `bootstrap/container.ts`, `bootstrap/server.ts`.
- **Công việc:**
  1. Tạo watcher adapter/service trong Container và inject vào controller.
  2. Chuyển server bootstrap sang graceful shutdown theo resource lifecycle.
  3. Đặt thứ tự stop scheduler/watcher/SSE/WS → HTTP close → DB close.
  4. Có shutdown timeout rõ ràng và log resource chưa đóng; không `process.exit(0)` ngay sau `server.close()`.
- **Acceptance:** SIGINT/SIGTERM không để watcher/file descriptor/listener tồn tại; DB chỉ đóng sau resource phụ thuộc DB đã dispose.

### Task 1.7 — Unit/integration tests cho watcher

- **File liên quan:** [Server] test files mới đặt cạnh module theo test convention của monorepo; test config xác minh ở Phase 0.
- **Test cases:** start/stop reference count; nhiều subscriber cùng root; `.git` dir; worktree `.git` file; ignored paths; add/change/unlink/rename; burst debounce; overflow; permission denied; disconnect; shutdown; root bị delete/rename.
- **Acceptance:** test xác nhận event schema và cleanup; không phụ thuộc Electron runtime.

---

## Phase 2 — Migrate File Explorer / editor file watching từ IPC sang Server

**Mục tiêu:** Code UI không đăng ký directory watcher ở Electron Main; watcher notifications đi qua SSE client/service; giữ nguyên behavior của File Explorer và dirty editor.

### Task 2.1 — Tạo Code events client/service

- **File liên quan:**
  - [UI] [NEW] `shared/services/code-events.client.ts` hoặc tên tương ứng với naming convention.
  - [UI] [NEW] `shared/services/filesystem-watch.client.ts` nếu cần tách trách nhiệm.
  - [Outside] Code API client, auth/token provider và type export.
- **Công việc:**
  1. Dùng fetch-based SSE streaming có Authorization header; xử lý reconnect/backoff/abort.
  2. Chỉ giữ một stream khi nhiều component cùng subscribe cùng root.
  3. Cung cấp subscribe/unsubscribe typed events cho File Explorer, FooterBar và Debug config observer.
  4. Khi root đổi hoặc module unmount, abort request và unregister server subscription.
  5. Khi nhận `rescanRequired` hoặc sequence gap, trigger targeted refresh.
- **Acceptance:** không có component tự tạo EventSource/fetch stream riêng cho cùng root; không lộ token trong URL/log.

### Task 2.2 — Migrate FileExplorer

- **File liên quan:**
  - [UI] `features/file-explorer/components/FileExplorer.tsx`.
  - [UI] `features/file-explorer/services/file-tree.service.ts`.
  - [UI] `shared/ipc/watch.ipc.ts`.
- **Công việc:**
  1. Thay `watchIpc.watchDir/onDirChanged/onPathRemoved/unwatchDir` bằng Code events client.
  2. Giữ logic invalidate subtree nhưng nhận normalized event batch từ server.
  3. Không refresh toàn bộ tree cho một file đổi nếu có thể xác định subtree.
  4. Giữ refresh full root khi watcher báo overflow/rescan required.
  5. Kiểm tra việc FileExplorer và FooterBar cùng subscribe một root có dùng chung subscription ở client hay không.
- **Acceptance:** File Explorer nhận add/change/remove/rename tương đương behavior cũ; không còn `fs:watch-dir` IPC từ component này.

### Task 2.3 — Migrate FooterBar Git invalidation

- **File liên quan:**
  - [UI] `app/layout/FooterBar.tsx`.
  - [UI] `shared/ipc/watch.ipc.ts`.
- **Công việc:**
  1. Bỏ watcher IPC riêng của FooterBar.
  2. Subscribe Git snapshot event, không gọi reload Git độc lập cho từng `fs:dir-changed`/`git:index-changed`.
  3. Chỉ refresh summary tương ứng khi `revision` thay đổi.
  4. Giữ state UI/loading/error behavior hiện tại.
- **Acceptance:** FooterBar không tạo watcher thứ hai vật lý, không reload status theo cả watcher event và timer cũ.

### Task 2.4 — Migrate Debug launch config watcher

- **File liên quan:**
  - [UI] `features/debug/components/Debug.tsx`.
  - [UI] Code events client.
- **Công việc:**
  1. Thay watcher root IPC được dùng để reload `.vscode/launch.json` bằng filesystem event stream.
  2. Filter event cho `launch.json`/`tasks.json` liên quan.
  3. Giữ user confirmation/unsaved config behavior nếu có.
  4. Trong Phase Debug migration, chỉ dùng watcher để trigger UI reload; config parsing và task runtime sẽ chuyển sau.
- **Acceptance:** sửa launch config ngoài ứng dụng vẫn được nhận diện; không reload đè nội dung đang chỉnh sửa nếu UI có dirty state.

### Task 2.5 — Đánh giá và xử lý FileWatcherService theo dõi file đang mở

- **File liên quan:**
  - [UI] `shared/services/file-watcher.service.ts`, `app/layout/ContentPanel.tsx`, `shared/ipc/watch.ipc.ts`.
  - [Main] `ipc/fs.handlers.ts`.
- **Công việc:**
  1. Xác minh toàn monorepo có gọi `fileWatcherService.watchFile()` thực tế hay không; archive hiện tại không thấy caller.
  2. Nếu đang dormant: không tự động revive; ghi nhận và loại code IPC chết sau khi grep xác nhận.
  3. Nếu có caller ngoài archive: chuyển file watch vào FileWatcherService dùng chung, không tạo Chokidar watcher độc lập cho từng editor nếu directory watcher đã cover.
  4. Giữ logic `ContentPanel` không ghi đè dirty editor buffer; phân biệt external change, editor dirty, file deleted và save conflict.
  5. Nếu cần so sánh content, chỉ đọc file khi có consumer cần; watcher event mặc định chỉ gửi path/mtime/reason.
- **Acceptance:** không có duplicate file watcher; editor dirty content được bảo toàn; xác định rõ file-watcher service còn dùng hay loại bỏ.

### Task 2.6 — Gỡ watcher IPC khỏi Code module và giữ compatibility có thời hạn

- **File liên quan:**
  - [UI] `shared/ipc/watch.ipc.ts`, `code.module.ts`.
  - [Main] `ipc/fs.handlers.ts`, `ipc/index.ts`, `index.ts`.
- **Công việc:**
  1. Cập nhật `watch.ipc.ts` thành compatibility shim hoặc xóa các method đã migrate sau khi toàn monorepo hết consumer.
  2. Gỡ `fs:watch-dir`/`fs:unwatch-dir`/`fs:watch-file`/`fs:unwatch-file` handler ở Main chỉ khi callsite audit xanh.
  3. Không xóa các handler native trong `fs.handlers.ts` như shell/open/cert nếu chúng vẫn cần Main.
- **Acceptance:** không có callsite watcher IPC còn hoạt động; các native fs/shell capability vẫn chạy.

---

## Phase 3 — Filesystem API completion, Replace All, path validation và Save As safety

**Mục tiêu:** chuyển phần filesystem I/O/replace/bulk validation ra Code Server; tận dụng API tree hiện có; bảo toàn path security và Save As semantics.

### Task 3.1 — Tận dụng `/fs/tree` cho initial project hydration

- **File liên quan:**
  - [UI] `Code.tsx`, `features/file-explorer/services/file-tree.service.ts`.
  - [Server] `api/routes/fs.route.ts`, `api/controllers/fs.controller.ts`, `application/services/fs/fs-query.service.ts`, `application/models/filesystem.types.ts`, `infrastructure/filesystem/fs-query.adapter.ts`.
- **Công việc:**
  1. Thay recursive `scanDirectory()` bằng một request `/fs/tree` khi project chưa có tree cache.
  2. Map `TreeNode` response thành `FileNode` của Renderer, tạo ID/path ổn định.
  3. Giữ depth/filter semantics hiện tại (archive UI dùng depth cap 8; server tree có depth cap riêng); không vô tình scan sâu hơn nhiều lần gây tốn I/O.
  4. Giữ loại trừ `node_modules`, hidden, root `worktrees` và các ignore rules theo đúng behavior cũ; cần đối chiếu query parameter/exclude hỗ trợ hiện tại.
  5. Nếu response tree quá lớn, cân nhắc trả root/lazy child hoặc giới hạn depth; không tải mọi file của repository lớn vào React state.
  6. Sửa mismatch nếu `TreeNode` không mang path: thêm field chỉ khi cần và tương thích, hoặc build path từ parent rõ ràng.
- **Acceptance:** một request tree thay cho chuỗi list-dir đệ quy; tree đúng path/children; project lớn không tạo memory spike.

### Task 3.2 — Chuyển Replace All sang Application Service

- **File liên quan:**
  - [Main] `ipc/fs.handlers.ts` (handler `fs:replace-all`, hiện dùng sync read/write).
  - [Server] [NEW] `application/services/fs/replace-all.service.ts`, `api/controllers/fs.controller.ts`, `api/routes/fs.route.ts`, `bootstrap/container.ts`, `application/ports/filesystem.port.ts` hoặc port mới nếu contract cần.
  - [UI] `features/search/components/Search.tsx`, `shared/ipc/fs.ipc.ts`.
- **Công việc:**
  1. Ghi lại request/response semantics cũ: file list, find/replace text, regex flag, case sensitivity, result count, per-file failure behavior.
  2. Implement async read/write, không dùng `readFileSync`/`writeFileSync` trong request handler.
  3. Chạy giới hạn concurrency có cấu hình; tránh `Promise.all` không giới hạn trên hàng chục nghìn file.
  4. Bỏ qua file binary/size quá lớn theo policy xác định; không tự thêm giới hạn nếu chưa tương thích UI.
  5. Regex phải được compile/validate trước khi ghi bất kỳ file nào; báo lỗi regex rõ ràng.
  6. Xử lý partial failure và trả danh sách file thành công/thất bại; không làm mất dữ liệu khi một file lỗi.
  7. Dùng atomic write/temporary file chỉ khi adapter và platform đảm bảo; giữ permissions/line endings theo semantics hiện tại.
- **Acceptance:** kết quả tương đương Replace All cũ; không block Electron Main; regex invalid không ghi nửa chừng; test permission/read-only/large file.

### Task 3.3 — Chuyển validate paths sang Server

- **File liên quan:**
  - [Main] `ipc/fs.handlers.ts` handler `fs:validate-paths`.
  - [Server] `FsController`, `FsQueryService` hoặc [NEW] `PathValidationService`, `PathAccessPort`, `ProjectPathAccessAdapter`, `fs.route.ts`.
  - [UI] `features/projects/components/ProjectPanel/ProjectPanel.tsx`, `shared/ipc/fs.ipc.ts`.
- **Công việc:**
  1. Tạo batch API nhận danh sách path và trả trạng thái tồn tại, directory/file type, readability nếu consumer cần.
  2. Dùng `fs.promises`/adapter async với concurrency limit.
  3. Không expose thông tin ngoài quyền project nếu endpoint có thể bị gọi bởi client khác.
  4. Chuẩn hóa path và xử lý case sensitivity/Windows drive/UNC/symlink đúng platform.
- **Acceptance:** trả shape tương thích `ProjectPanel`; không còn serial `existsSync/statSync` trong Main.

### Task 3.4 — Bảo toàn Save As ngoài project

- **File liên quan:**
  - [UI] `Code.tsx`, `features/workspace/components/File.tsx`, `shared/ipc/fs.ipc.ts`.
  - [Main] native dialog handler (không chuyển), `ipc/fs.handlers.ts` write handler.
  - [Server] `FsController.writeFile`, `FsWriteService`, `PathAccessPort`, `ProjectPathAccessAdapter`.
  - [Outside] Code API client, dialog/preload implementation.
- **Công việc:**
  1. Giữ native Save Dialog ở Main.
  2. Sau khi user chọn path, cấp một capability/grant scoped cho đúng path và đúng thao tác write; grant có TTL/ngắn hạn và one-time use nếu khả thi.
  3. Server xác minh grant thay vì bỏ qua `withinProject` hoặc mở quyền write ngoài project toàn cục.
  4. Giữ behavior Save As trong project và ngoài project.
  5. Không để arbitrary renderer cung cấp path tùy ý để ghi file ngoài project.
- **Acceptance:** Save As hoạt động; path traversal/symlink/sensitive file policy không bị nới lỏng; path ngoài project chỉ ghi khi có explicit native-dialog authorization.

### Task 3.5 — Chuẩn hóa async filesystem path và error mapping

- **File liên quan:**
  - [Server] `infrastructure/filesystem/fs-query.adapter.ts`, `fs-write.adapter.ts`, `node-file.adapter.ts`, `api/controllers/fs.controller.ts`, `application/errors/app.error.ts`.
- **Công việc:**
  1. Rà mọi filesystem method được dùng bởi Code API để chắc chắn không có sync I/O nặng trong request path.
  2. Thống nhất ENOENT/EACCES/EPERM/ENOTDIR/path denied mapping.
  3. Bảo vệ chống symlink escape và path traversal sau canonicalization.
  4. Đo concurrency khi directory scan/copy/delete lớn.
- **Acceptance:** không còn sync filesystem trên hot request path mới; path policy có test hồi quy.

---

## Phase 4 — Git Snapshot Service, scheduler và loại bỏ polling trùng lặp

**Mục tiêu:** server trở thành nguồn sự thật cho Git status/Explorer/remote snapshot; Renderer chỉ subscribe snapshot và hiển thị.

### Task 4.1 — Lập snapshot contract và consumer map

- **File liên quan:**
  - [Server] `application/models/git-status.types.ts`, `application/services/git/git-status.service.ts`, `git-explorer.service.ts`, `git-remote.service.ts`, `git-services.ts`, `api/controllers/git.controller.ts`, `api/routes/git.route.ts`.
  - [UI] `features/workspace/hooks/useGitFileStatus.ts`, `app/layout/FooterBar.tsx`, `features/file-explorer/components/FileExplorer.tsx`, `ScopeBlocks.tsx`, `features/projects/components/ProjectPanel/ProjectPanel.tsx`, `features/projects/components/SessionCard/SessionGitStats.tsx` (nếu consumer còn hoạt động).
- **Công việc:**
  1. Liệt kê chính xác fields được từng component tiêu thụ; không tạo DTO dư thừa.
  2. Phân biệt state cần refresh ngay (index/worktree) và remote state có thể refresh chậm.
  3. Định nghĩa `revision/generatedAt` và normalized file status model.
  4. Giữ nguyên endpoints cũ trong giai đoạn chuyển.
- **Acceptance:** snapshot contract có consumer mapping; không mất field đang dùng.

### Task 4.2 — Implement GitSnapshotService

- **File liên quan:**
  - [Server] [NEW] `application/services/git/git-snapshot.service.ts`.
  - [Server] `application/services/git/git-status.service.ts`, `git-explorer.service.ts`, `git-diff.service.ts`, `git-remote.service.ts`, `git-services.ts`.
- **Công việc:**
  1. Cache snapshot theo canonical repository root.
  2. Dùng singleflight/in-flight promise để nhiều request cùng repo không chạy `git status` lặp.
  3. Gộp các query có thể dùng chung output; không gọi lại diff/stat nếu snapshot chưa invalidate.
  4. Có freshness policy cho status local và remote data; tách `localRevision`/`remoteUpdatedAt` nếu cần.
  5. Cập nhật snapshot sau Git mutation (stage/commit/checkout/push/fetch/branch switch) thay vì đợi timer.
  6. Không cache lỗi authorization hoặc repo invalid thành snapshot success.
- **Acceptance:** nhiều consumer cùng root dùng chung computation; snapshot invalidation đúng sau mutation.

### Task 4.3 — Implement GitRefreshScheduler

- **File liên quan:**
  - [Server] [NEW] `application/services/git/git-refresh-scheduler.service.ts`, `bootstrap/container.ts`, `bootstrap/server.ts`.
  - [Server] `application/services/git/git-remote.service.ts`.
- **Công việc:**
  1. Quản lý lịch refresh theo active subscribed repository.
  2. Loại bỏ timer của từng component; server không fetch toàn bộ repository khi không có consumer nếu không có product requirement.
  3. Không chạy concurrent fetch cùng root; áp dụng singleflight + cancellation/shutdown.
  4. Giữ remote fetch cadence mặc định theo behavior hiện tại (~30 giây ở ScopeBlocks) cho đến khi benchmark/product xác định giá trị mới.
  5. Không fetch khi network offline liên tục; dùng backoff và ghi nhận last error.
  6. Tách fetch remote khỏi status local để thao tác save file không gây fetch remote.
- **Acceptance:** một scheduler/repo; không có duplicate fetch; scheduler dừng khi hết subscription hoặc shutdown theo policy.

### Task 4.4 — Kết nối File Watcher với Git invalidation

- **File liên quan:**
  - [Server] `application/services/fs/file-watcher.service.ts`, `application/services/git/git-snapshot.service.ts`, `bootstrap/container.ts`.
- **Công việc:**
  1. Map `.git/index`, `HEAD`, refs và worktree events sang invalidation category.
  2. File content changes ngoài `.git` chỉ refresh status local khi cần; không refresh remote snapshot.
  3. Hợp nhất event burst thành một refresh task theo root.
  4. Khi chính Code Server ghi file hoặc chạy Git command, coalesce watcher event với explicit invalidate để tránh double computation.
- **Acceptance:** một burst change chỉ tạo tối đa một refresh đang chạy cho root; status cuối cùng phản ánh filesystem/Git mới.

### Task 4.5 — Publish Git snapshot qua SSE

- **File liên quan:**
  - [Server] `api/http/sse.ts`, [NEW hoặc EXTEND] Git events controller/route, `api/controllers/controller-set.ts`, `api/routes/routes.ts`.
  - [UI] [NEW] Code events client/store.
- **Công việc:**
  1. Phát snapshot revision hoặc delta nhỏ, không broadcast toàn bộ snapshot không giới hạn.
  2. Hỗ trợ initial snapshot khi client subscribe.
  3. Xử lý reconnect/sequence gap bằng request snapshot mới.
  4. Chỉ emit cho subscriber có quyền với root/repo tương ứng.
- **Acceptance:** client không cần poll status liên tục; reconnect không làm UI mắc kẹt với snapshot cũ.

### Task 4.6 — Migrate Git UI consumers

- **File liên quan:**
  - [UI] `features/workspace/hooks/useGitFileStatus.ts`, `app/layout/FooterBar.tsx`, `features/file-explorer/components/ScopeBlocks.tsx`, `features/file-explorer/components/FileExplorer.tsx`, `features/projects/components/ProjectPanel/ProjectPanel.tsx`, các Git stores/hooks có consumer status.
- **Công việc:**
  1. Thay `useGitFileStatus` polling 15s bằng shared snapshot subscription.
  2. Thay FooterBar poll 15s bằng snapshot subscription.
  3. Bỏ `ScopeBlocks` fetch timer 30s; UI chỉ hiển thị remote snapshot do scheduler cập nhật.
  4. Xử lý fetch thủ công từ ProjectPanel bằng endpoint server; scheduler không chạy trùng với manual fetch.
  5. Đưa parse status output khỏi Renderer nếu snapshot API trả normalized model.
  6. Đảm bảo mount/unmount component không tạo thêm Git refresh timer.
- **Acceptance:** không còn polling Git status trong các consumer đã migrate; không duplicate fetch/status command trên một repo.

### Task 4.7 — Git snapshot performance tests

- **Test cases:** nhiều consumer cùng root; nhiều root; watcher event burst; explicit Git mutation; network offline; remote fetch failure; branch switch; worktree root; repository lớn; unsubscribe/shutdown.
- **Acceptance:** instrumentation ghi số Git command/snapshot refresh; đạt ngưỡng giảm lệnh so với baseline đã thống nhất ở Phase 0.

---

## Phase 5 — Git branch/worktree/synchronization operations sang Code Server

**Mục tiêu:** chuyển các thao tác Code UI còn gọi Git IPC về Git Application services/API; bảo toàn progress, cancellation, validation và behavior worktree.

### Task 5.1 — Audit và phân nhóm Git Main handler

- **File liên quan:**
  - [Main] `ipc/git.handlers.ts`, `ipc/index.ts`.
  - [UI] `shared/ipc/git.ipc.ts`, `features/git/components/GitView.tsx`, `CreateBranchModal.tsx`, `SyncBranchModal.tsx`, `SyncFileDiffModal.tsx`, `SyncBranch/SyncDiffPanel.tsx`, `features/projects/hooks/useBranchActions.ts`, `ScopeTransferModal.tsx`.
  - [Server] `api/routes/git.route.ts`, `git.controller.ts`, `application/services/git/*`, `application/services/projects/worktree.service.ts`, `infrastructure/git/*`.
- **Công việc:**
  1. Lập mapping IPC channel → method Git CLI → consumer → API hiện có.
  2. Tận dụng API hiện có cho status, branch list, log, diff, checkout, commit, stage/unstage, fetch/push, scope transfer.
  3. Liệt kê thao tác còn thiếu: worktree preview/cancel/create, branch delete, remote branch delete/exists, branch sync preview/apply, unpushed files, branch sync file diff, worktree file diff.
  4. Xác định progress payload và cancellation semantics hiện tại.
- **Acceptance:** channel mapping đầy đủ; không tạo endpoint trùng với endpoint đã có.

### Task 5.2 — Bổ sung Branch/Worktree use cases

- **File liên quan:**
  - [Server] [MODIFY] `application/services/git/git-branch.service.ts` hoặc service branch hiện có, `application/services/projects/worktree.service.ts`, [NEW nếu cần] `application/services/git/git-worktree.service.ts`.
  - [Server] `application/ports/git-command.port.ts`, `git-branch.port.ts`, `process-runner.port.ts`.
  - [Server] [NEW/EXTEND] `api/controllers/git.controller.ts`, `api/routes/git.route.ts`, `application/models/*`.
- **Công việc:**
  1. Thực hiện branch delete và remote branch delete qua use case được validate root/branch ref.
  2. Di chuyển worktree preview, create và cancel sang server.
  3. Không để branch name/ref đi trực tiếp vào shell string; dùng command args và validate ref format.
  4. Kiểm tra path access và worktree root trước khi tạo/xóa.
  5. Bảo đảm cleanup khi preview bị cancel hoặc client disconnect.
- **Acceptance:** branch/worktree operations hoạt động tương đương IPC cũ; không shell injection/path escape; worktree DB/path registry nhất quán.

### Task 5.3 — Bổ sung BranchSyncService

- **File liên quan:**
  - [Server] [NEW] `application/services/git/git-branch-sync.service.ts`.
  - [Server] `application/services/git/git-diff.service.ts`, `git-history.service.ts`, `git-write.service.ts`, `git-remote.service.ts`, `infrastructure/git/git-command.adapter.ts`.
  - [Server] `api/controllers/git.controller.ts`, `api/routes/git.route.ts`.
- **Công việc:**
  1. Chuyển preview sync, unpushed files, per-file diff và apply sync.
  2. Giữ chính xác semantics merge/rebase/cherry-pick/apply hiện tại; audit code Main trước khi port.
  3. Xây operation/job id cho sync nhiều bước, progress và cancellation.
  4. Đảm bảo apply có guard dirty worktree, conflict handling và rollback strategy phù hợp.
  5. Mọi file path trong sync diff phải được normalize và giới hạn trong repo/worktree hợp lệ.
- **Acceptance:** preview/apply file list và diff tương đương logic cũ; conflict không làm mất uncommitted changes.

### Task 5.4 — Progress và cancellation transport

- **File liên quan:**
  - [Server] `api/http/sse.ts`, Git controller/routes, [NEW] job/progress publisher nếu thực sự cần.
  - [UI] Git modals và `shared/ipc/git.ipc.ts`.
- **Công việc:**
  1. Thay `_event.sender.send(...)` bằng operation progress event qua SSE.
  2. Tạo API cancel theo `jobId` hoặc cancel signal; không dùng đóng UI như cancellation nếu tác vụ cần cleanup.
  3. Duy trì progress ordering và final result/error.
  4. Khi client mất kết nối, áp dụng policy: operation tiếp tục/được cancel; ghi rõ theo loại task.
- **Acceptance:** UI progress bar/status không regress; cancel không để child process/worktree tạm tồn tại.

### Task 5.5 — Migrate Git UI và gỡ Git IPC

- **File liên quan:**
  - [UI] các Git UI callsite ở Task 5.1, `shared/ipc/git.ipc.ts`.
  - [Main] `ipc/git.handlers.ts`, `ipc/index.ts`, `index.ts`.
- **Công việc:**
  1. Chuyển từng feature sang `codeApi.git.*`.
  2. Giữ UI dialog, confirm, progress rendering, error toast ở Renderer.
  3. Xóa wrapper IPC chỉ khi không còn consumer ngoài Code.
  4. Nếu Main Git handler còn dùng bởi module khác, tách phần dùng chung trước; không xóa toàn bộ file.
- **Acceptance:** tất cả Code UI Git operation đã migrate; repo-wide grep chứng minh channel cũ không còn consumer hoặc vẫn được giữ có chủ đích.

---

## Phase 6 — Chuyển workload tính toán: tree hydration, Quick Open và Git Graph

**Mục tiêu:** loại bỏ công việc scan/sort/graph data nặng khỏi React render path; Renderer vẫn sở hữu UI rendering/interaction.

### Task 6.1 — Tối ưu tree hydration

- **File liên quan:**
  - [UI] `Code.tsx`, `features/file-explorer/services/file-tree.service.ts`.
  - [Server] `FsQueryService`, `FsQueryAdapter`, `/fs/tree` route/controller.
- **Công việc:**
  1. Dùng `/fs/tree` cho initial hydration thay recursive `listDir`.
  2. Giữ lazy loading nếu tree quá lớn; không bắt buộc trả full subtree cho project lớn.
  3. Giữ cache tree theo project root/revision; invalidate theo watcher event batch.
  4. Không rehydrate toàn bộ file tree trên mọi Git status update.
- **Acceptance:** số request initial scan giảm rõ so với baseline; không render toàn bộ tree khi không cần.

### Task 6.2 — Chuyển Quick Open fuzzy ranking sang Server

- **File liên quan:**
  - [UI] `features/workspace/components/modals/QuickOpenModal.tsx`.
  - [Server] [NEW] `application/services/fs/quick-open.service.ts`, `FsQueryService`/`FsQueryAdapter`, `FsController`, `fs.route.ts`.
  - [Outside] Code API client/types.
- **Công việc:**
  1. Tạo endpoint nhận root/query/limit và trả ranked path list.
  2. Chuyển `scoreMatch()` và sorting sang backend; tái sử dụng file index/list đã có thay vì scan repository mỗi ký tự.
  3. Debounce query ở Renderer ở mức UI hợp lý; cancel request cũ và loại response stale theo request sequence.
  4. Giữ tab navigation, keyboard selection, preview, tree grouping/expand ở Renderer nếu phụ thuộc UI state.
  5. Giới hạn kết quả theo behavior hiện tại (archive dùng `MAX_RESULTS=100`) cho tới khi product xác nhận khác.
- **Acceptance:** Renderer không tự fuzzy-score toàn bộ file list; response đúng query mới nhất; latency được benchmark.

### Task 6.3 — Chuyển Git Graph lane calculation có điều kiện

- **File liên quan:**
  - [UI] `features/git/hooks/useGitGraph.ts`, `features/git/utils/graph.util.ts`.
  - [Server] `application/services/git/git-history.service.ts`, [NEW nếu cần] `git-graph.service.ts`, Git API route/controller.
  - [Server] [OPTIONAL] `infrastructure/workers/git-graph.worker.ts`.
- **Công việc:**
  1. Profiling riêng `buildGraph()` với history thực tế trước khi chuyển.
  2. Nếu lane allocation đáng kể: chuyển pure graph row calculation sang server hoặc worker.
  3. Nếu computation nhỏ, giữ ở Renderer thay vì tăng API payload/latency; có thể tối ưu memoization/virtualization.
  4. Renderer vẫn vẽ line/commit nodes, hover, click, scroll và virtualized rows.
  5. Không chuyển geometry phụ thuộc kích thước DOM.
- **Acceptance:** quyết định có số đo; graph output pixel/semantic equivalent; server event loop không bị block.

### Task 6.4 — Virtualization và state update audit

- **File liên quan:**
  - [UI] `FileExplorer.tsx`, `QuickOpenModal.tsx`, Git graph components, các stores liên quan.
- **Công việc:**
  1. Kiểm tra tree/graph list virtualization có sẵn; chỉ bổ sung nếu profiler chứng minh số node render gây FPS drop.
  2. Tránh thay toàn bộ store object khi chỉ một file status đổi.
  3. Dùng keyed selector/memoization để chỉ component liên quan re-render.
  4. Không chuyển rendering sang Server; tối ưu React render path đúng nơi.
- **Acceptance:** số React commit/render và long task giảm so với baseline trong scenario tương đương.

---

## Phase 7 — Terminal Runtime: PTY, process inspection và history

**Mục tiêu:** Electron Main không còn sở hữu PTY hoặc process polling của Code Terminal; Code Server sở hữu terminal session runtime; Renderer chỉ render xterm và gửi input qua WebSocket.

### Task 7.1 — Xác minh native runtime/package support

- **File liên quan:**
  - [Main] `ipc/terminal.handlers.ts`, `services/server-spawner.ts`.
  - [Server] `main.ts`, `bootstrap/server.ts`, `infrastructure/process/process-runner.ts`.
  - [Outside] package manifests, native rebuild scripts, Electron Utility Process packaging config.
- **Công việc:**
  1. Xác minh `node-pty` có thể load trong Code Server Utility Process với ABI hiện tại.
  2. Xác định shell environment/cwd/env inheritance hiện tại từ Main và yêu cầu tương đương khi server spawn.
  3. Xác minh khả năng chạy `ps`, `ss`, `lsof` và platform-specific process inspection.
  4. Quyết định session policy khi server restart/stop.
- **Acceptance:** có spike tối thiểu spawn/resize/write/kill PTY từ Code Server packaged build trước khi migrate UI.

### Task 7.2 — Định nghĩa PTY port và Terminal Application service

- **File liên quan:**
  - [Server] [NEW] `application/ports/terminal/pty.port.ts`.
  - [Server] [NEW] `application/services/terminal/terminal-session.service.ts`.
  - [Server] [NEW] `application/services/terminal/terminal-history.service.ts`.
  - [Server] `application/ports/process-runner.port.ts`.
- **Công việc:**
  1. PTY port mô tả spawn/write/resize/kill/onData/onExit/dispose, không leak node-pty type ra Application.
  2. TerminalSessionService quản lý session id, owner/client binding, cwd validation, env policy, resize, process exit và cleanup.
  3. Terminal history service giữ max history size hiện tại (archive Main giới hạn khoảng 2 MiB) cho tới khi có quyết định thay đổi.
  4. Giữ panelId/session mapping có compatibility với workspace terminal UI.
- **Acceptance:** service test bằng fake PTY; session không thể bị client khác điều khiển chỉ bằng đoán ID.

### Task 7.3 — Implement NodePtyAdapter và ProcessInspector

- **File liên quan:**
  - [Server] [NEW] `infrastructure/process/node-pty.adapter.ts`, `process-inspector.adapter.ts`.
  - [Main] `ipc/terminal.handlers.ts` làm behavioral reference.
- **Công việc:**
  1. Port logic spawn node-pty, shell selection, cwd/env, cols/rows.
  2. Port process polling `ps` và port listening `ss`/`lsof` sang adapter độc lập.
  3. Không poll mỗi 2 giây nếu UI không cần; cho phép subscriber count/visibility-aware cadence và event-driven process exit khi khả thi.
  4. Áp concurrency limit và timeout cho inspection commands.
  5. Kill foreground/process tree đúng platform; không dùng PID người dùng cung cấp mà thiếu ownership validation.
- **Acceptance:** không có node-pty/process polling trong Main; process info đúng trên OS support matrix.

### Task 7.4 — Thêm HTTP API và WebSocket gateway

- **File liên quan:**
  - [Server] [NEW] `api/controllers/terminal.controller.ts`, `api/routes/terminal.route.ts`, `api/websocket/terminal.gateway.ts`, `api/contracts/terminal.contract.ts`.
  - [Server] `bootstrap/server.ts`, `app.ts`, `bootstrap/container.ts`.
  - [Outside] WS client/API auth utilities.
- **Công việc:**
  1. Chuyển Express app từ `app.listen()` sang `http.createServer(app)` nếu gateway cần share listener; giữ `createApp()` tách khỏi listen.
  2. Gắn WS upgrade route có origin/auth check và ticket ngắn hạn.
  3. Thêm message validation, max payload, per-session authorization, backpressure và heartbeat.
  4. Xử lý socket close/terminal exit/server shutdown; không leak PTY nếu renderer đóng cửa sổ.
  5. API HTTP dùng cho create/resize/kill/history; WS cho data channel.
- **Acceptance:** terminal interactive không bị HTTP-per-keystroke; auth và cleanup được test.

### Task 7.5 — Migrate Terminal Renderer và Agent run-command

- **File liên quan:**
  - [UI] `features/workspace/components/Terminal.tsx`, `features/workspace/components/WorkspaceViews.tsx`, `features/projects/components/ProjectPanel/ProjectPanel.tsx`, `agent/tools/run-command/run-command.handler.ts`, `run-command.executor.ts`, `run-command/index.ts`, `shared/ipc/terminal.ipc.ts`.
  - [Main] `ipc/terminal.handlers.ts`, `ipc/index.ts`, `index.ts`.
- **Công việc:**
  1. Giữ xterm rendering, keyboard, selection, scroll, fit/ResizeObserver và terminal tab state ở Renderer.
  2. Thay spawn/write/resize/kill/history IPC bằng Terminal API/WS client.
  3. Cập nhật Agent run-command để gọi server-side command execution/session phù hợp, không vòng qua IPC Terminal cũ.
  4. Đảm bảo agent tool không có quyền vượt cwd/permission policy chỉ vì được gọi từ server.
  5. Giữ process-info display và kill-foreground behavior.
- **Acceptance:** Terminal và Agent run-command hoạt động; UI layout vẫn mượt; Main không quản lý PTY.

### Task 7.6 — History data migration và lifecycle tests

- **File liên quan:**
  - [Main] `ipc/terminal.handlers.ts` (đọc history path hiện tại trong `app.getPath('userData')/terminal-history`).
  - [Server] [NEW] terminal history storage adapter/service; `config/server.config.ts`.
- **Công việc:**
  1. Quyết định dataDir đích và giữ khả năng đọc history từ path cũ.
  2. Migrate một lần hoặc dual-read trong thời gian chuyển đổi; không xóa history cũ trước khi verify.
  3. Test close tab, close window, server shutdown, app crash, session limit và history overflow.
- **Acceptance:** không mất history sau upgrade; không orphan PTY process.

---

## Phase 8 — Debug Runtime: launch config, tasks, adapter process và DAP transport

**Mục tiêu:** đưa config file I/O, task execution, Debug Adapter process và socket transport sang Code Server; Renderer giữ debug UI và client-side debugging state.

### Task 8.1 — Tách Debug application contracts

- **File liên quan:**
  - [Main] `ipc/debug.handlers.ts` làm behavioral reference.
  - [Server] [NEW] `application/ports/debug/debug-adapter.port.ts`, `debug-task.port.ts`, `debug-session.port.ts` hoặc port nhỏ phù hợp.
  - [Server] [NEW] `application/services/debug/launch-config.service.ts`, `debug-task.service.ts`, `debug-session.service.ts`.
- **Công việc:**
  1. Phân biệt use case parse config/task với adapter process/socket.
  2. Giữ JSONC parsing, variable resolution, platform overrides và config defaults tương đương hiện tại.
  3. Không đưa Electron `app.getAppPath()`/`process.resourcesPath` trực tiếp vào Application; truyền resource resolver từ Infrastructure/bootstrap.
  4. Không đưa DAP protocol implementation vào Domain.
- **Acceptance:** Application service test không cần Electron/child_process/socket.

### Task 8.2 — Implement Debug Infrastructure adapters

- **File liên quan:**
  - [Server] [NEW] `infrastructure/debug/js-debug.adapter.ts`, `dap-socket.adapter.ts`.
  - [Server] `infrastructure/process/process-runner.ts`, `bootstrap/container.ts`.
  - [Main] `ipc/debug.handlers.ts`.
  - [Outside] path đóng gói `resources/js-debug/js-debug/src/dapDebugServer.js`.
- **Công việc:**
  1. Di chuyển adapter path/resource resolution sang cấu hình server có thể hoạt động ở dev và packaged app.
  2. Chuyển process spawn, port selection/probe, TCP connect, DAP framing và cleanup.
  3. Không giả định `process.execPath` trong Utility Process giống Electron Main; xác minh executable/runtime path cần cho js-debug.
  4. Tránh port race và local socket exposure ngoài loopback.
  5. Quản lý adapter lifecycle theo session, timeout và exit signal.
- **Acceptance:** Code Server spawn/stop js-debug adapter trong packaged app; không còn Debug child process do Main sở hữu.

### Task 8.3 — Chuyển launch/tasks file I/O và preLaunchTask

- **File liên quan:**
  - [Server] Debug Application/Infrastructure mới, FileWatcherService, `FsQueryService`.
  - [UI] `features/debug/components/Debug.tsx`.
  - [Main] `ipc/debug.handlers.ts`.
- **Công việc:**
  1. Đọc `launch.json`, `tasks.json` và package scripts từ server bằng path authorization.
  2. Chạy `preLaunchTask` bằng ProcessRunner với output stream và cancellation.
  3. Giữ thứ tự resolve task → run task → launch adapter.
  4. Dùng watcher event server để báo config file changed.
  5. Không cho task chạy tùy ý ngoài project mà thiếu policy/consent.
- **Acceptance:** launch flow và task output tương đương; path/cwd/env policy có test.

### Task 8.4 — DAP WebSocket gateway

- **File liên quan:**
  - [Server] `api/websocket/debug.gateway.ts`, `api/controllers/debug.controller.ts`, `api/routes/debug.route.ts`, `bootstrap/server.ts`.
  - [UI] [NEW/EXTEND] Debug WS client.
- **Công việc:**
  1. Chọn transport WS có framing rõ: DAP message objects hoặc raw framed stream; tránh double parsing không cần thiết.
  2. Ràng buộc WS connection với một debug session đã xác thực.
  3. Xử lý reconnect policy, adapter disconnect, pending request failure và output notifications.
  4. Hạn chế message size và đóng session khi owner lifecycle kết thúc theo policy.
- **Acceptance:** DAP request/response/notification đi đúng thứ tự; session không bị truy cập chéo.

### Task 8.5 — Migrate Debug UI và gỡ Main Debug IPC

- **File liên quan:**
  - [UI] `features/debug/components/Debug.tsx`, `features/debug/stores/debug.store.ts`, `shared/ipc/debug.ipc.ts`, `app/layout/ContentPanel.tsx` nếu có subscriber liên quan.
  - [Main] `ipc/debug.handlers.ts`, `ipc/index.ts`, `index.ts`.
- **Công việc:**
  1. Chuyển config/task/start/stop/adapter operations sang Code API.
  2. Giữ breakpoint, threads, stack, variables, watch expressions, debug toolbar và UI state ở Renderer.
  3. Nếu `debug.store.ts` đang tự quản lý DAP sequence/pending requests, quyết định giữ client state và chỉ thay transport; không chuyển toàn bộ state UI lên server.
  4. Gỡ Debug IPC sau repo-wide callsite audit.
- **Acceptance:** Debug workflow không đổi về behavior; Main không còn spawn/forward DAP process cho Code module.

---

## Phase 9 — Design Service: CRUD, file storage và compiler

**Mục tiêu:** chuyển Design data access và TSX/CSS compile khỏi Electron Main; Electron Main chỉ giữ protocol registration và native media resolution.

### Task 9.1 — Audit data identity, path và compatibility

- **File liên quan:**
  - [Main] `storage/DesignStorage.ts`, `ipc/design.handlers.ts`.
  - [Server] `config/server.config.ts`, `infrastructure/filesystem/project-storage.adapter.ts`, `bootstrap/container.ts`.
  - [UI] `features/design/stores/design.store.ts`, `features/design/components/DesignCard.tsx`.
  - [Outside] project ID resolver/ProjectStorage package nếu có.
- **Công việc:**
  1. Ghi nhận chính xác Design root hiện tại: `app.getPath('home')/.phantoma/code/...` và cách tạo project slug/ID.
  2. So sánh `ProjectStorage.getProjectId(projectPath)` của Main với project/worktree identity trong Code Server DB.
  3. Không giả định hai hệ ID giống nhau; tạo mapping adapter nếu cần.
  4. Ghi lại meta JSON, source file layout, naming, default page và asset/media path.
  5. Xác định `phantoma-design://` đang resolve slug/id/page theo contract nào.
- **Acceptance:** data migration/compatibility design được duyệt trước khi đổi storage owner.

### Task 9.2 — Tạo Design Storage Port và adapter

- **File liên quan:**
  - [Server] [NEW] `application/ports/design/design-storage.port.ts`.
  - [Server] [NEW] `infrastructure/design/design-file-storage.adapter.ts`.
  - [Server] [NEW] `application/services/design/design.service.ts`.
  - [Main] `storage/DesignStorage.ts`.
- **Công việc:**
  1. Port mô tả list/create/read/update/delete và source/page operations.
  2. Implement async filesystem I/O; không dùng sync fs trong request.
  3. Giữ format/data root tương thích để không cần migrate file data trong phase đầu.
  4. Xác thực project ownership/path trước mỗi operation.
  5. Không trả path nội bộ nhạy cảm nếu UI không cần.
- **Acceptance:** Server đọc được dữ liệu Design cũ mà không duplicate/overwrite; CRUD smoke test.

### Task 9.3 — Tạo PageCompiler và compile cache

- **File liên quan:**
  - [Server] [NEW] `application/ports/design/page-compiler.port.ts`.
  - [Server] [NEW] `infrastructure/design/esbuild-page-compiler.adapter.ts`.
  - [Server] [NEW] `application/services/design/design-compiler.service.ts`.
  - [Main] `ipc/design.handlers.ts`.
  - [Outside] esbuild/PostCSS/Tailwind package/asset config.
- **Công việc:**
  1. Di chuyển logic `compilePage()` và dependency resolution từ Main.
  2. Bảo toàn alias/TSX transform/Tailwind config/CSS output semantics.
  3. Cache compile theo source hash + compiler config/version, không compile lại nếu không đổi.
  4. Invalidate cache theo watcher khi TSX/CSS/assets thay đổi.
  5. Đưa compile vào Worker/subprocess nếu profiling chỉ ra CPU work block server event loop.
  6. Giới hạn resource, timeout và output size để compile không treo server.
- **Acceptance:** output Design tương đương; repeated load dùng cache; compile nặng không block API critical path.

### Task 9.4 — Design HTTP API và render endpoint

- **File liên quan:**
  - [Server] [NEW] `api/controllers/design.controller.ts`, `api/routes/design.route.ts`, `api/contracts/design.contract.ts`, `controller-set.ts`, `routes.ts`, `bootstrap/container.ts`.
  - [UI] `features/design/stores/design.store.ts`, `DesignCard.tsx`, `shared/ipc/design.ipc.ts`.
- **Công việc:**
  1. Tạo list/create/update/delete/read/render API với response mapping tương thích.
  2. Render endpoint phải validate `designId`/page path, chặn traversal và asset path escape.
  3. Đảm bảo route render có auth hoặc protocol bridge có ticket; không mở endpoint compile arbitrary local path.
  4. Cập nhật store sang Code API; giữ loading/error state và design selection.
- **Acceptance:** Design CRUD/render hoạt động như trước; không thể đọc/compile file ngoài design root.

### Task 9.5 — Giữ Electron protocol bridge và loại bỏ compiler khỏi Main

- **File liên quan:**
  - [Main] `ipc/design.handlers.ts`, `storage/DesignStorage.ts`, `index.ts`, `ipc/index.ts`.
  - [UI] `DesignCard.tsx`.
- **Công việc:**
  1. Giữ đăng ký `phantoma-design://` và `media` protocol trong Main vì phụ thuộc Electron protocol.
  2. Chuyển `phantoma-design://page/...` thành bridge/proxy an toàn tới Code Server render endpoint; cần auth/ticket và timeout.
  3. Giữ resolver native media nếu Electron protocol cần quyền hoặc đường dẫn đặc thù.
  4. Gỡ import esbuild/PostCSS/Tailwind và compile logic khỏi Main.
  5. Gỡ `DesignStorage` khỏi Main sau khi không còn consumer.
- **Acceptance:** protocol URL cũ vẫn mở được; Main không còn CRUD/compile Design; media assets không bị broken.

---

## Phase 10 — Electron Main cleanup, compatibility removal và kiến trúc cuối

**Mục tiêu:** loại các IPC handler đã migrate, làm Main mỏng và không phá module ngoài Code.

### Task 10.1 — Rà lại Main fs handlers

- **File liên quan:**
  - [Main] `ipc/fs.handlers.ts`, `ipc/index.ts`, `index.ts`.
  - [UI] `shared/ipc/fs.ipc.ts`, `shared/ipc/watch.ipc.ts`.
- **Công việc:**
  1. Gỡ `fs:watch-dir`, `fs:unwatch-dir`, `fs:watch-file`, `fs:unwatch-file`, `fs:replace-all`, `fs:validate-paths` nếu không còn caller.
  2. Giữ shell open path/external, native certificate install, Save Dialog bridge hoặc capability khác phụ thuộc OS.
  3. Không xóa cả `fs.handlers.ts` chỉ vì watcher đã chuyển.
- **Acceptance:** Main fs handler chỉ giữ native/system integration được inventory xác nhận.

### Task 10.2 — Gỡ Git IPC handlers đã chuyển

- **File liên quan:**
  - [Main] `ipc/git.handlers.ts`, `ipc/index.ts`, `index.ts`.
  - [UI] `shared/ipc/git.ipc.ts`.
- **Công việc:**
  1. Xóa handler theo từng channel sau khi API replacement đã production-ready.
  2. Giữ lại các Git capability được module khác sử dụng cho tới khi có migration riêng.
  3. Không để hai implementation ghi Git state đồng thời không có arbitration.
- **Acceptance:** repo-wide callsite search không còn channel đã remove; Git API là owner duy nhất của Code operations.

### Task 10.3 — Gỡ Terminal/Debug/Design IPC runtime

- **File liên quan:**
  - [Main] `ipc/terminal.handlers.ts`, `ipc/debug.handlers.ts`, `ipc/design.handlers.ts`, `storage/DesignStorage.ts`, `ipc/index.ts`, `index.ts`.
  - [UI] `shared/ipc/terminal.ipc.ts`, `debug.ipc.ts`, `design.ipc.ts`.
- **Công việc:**
  1. Gỡ Terminal PTY manager và process polling khỏi Main sau khi WebSocket/API migration hoàn tất.
  2. Gỡ Debug spawn/adapter/socket handler sau khi DAP flow ổn định.
  3. Gỡ Design compile/storage handler nhưng giữ protocol/native integration cần thiết.
  4. Chỉ xóa wrapper IPC không còn consumer.
- **Acceptance:** Main không giữ resource runtime Code đã chuyển; no orphan process; native protocol vẫn hoạt động.

### Task 10.4 — Main entry/index cleanup

- **File liên quan:**
  - [Main] `index.ts`, `ipc/index.ts`, `services/server-spawner.ts`, các runtime handler exports.
- **Công việc:**
  1. Bỏ đăng ký các handler đã xóa.
  2. Giữ `server-spawner` và runtime lifecycle/health integration.
  3. Đảm bảo Code Server start/stop và Main shutdown theo đúng thứ tự.
  4. Không trộn cleanup các nhóm `backup`, `agent-tool`, `sql-viewer` vào migration Code Server nếu chưa có plan riêng.
- **Acceptance:** Main startup không import package chỉ còn dùng bởi Code runtime đã chuyển.

---

## Phase 11 — Performance verification, hardening và Definition of Done

**Mục tiêu:** chứng minh migration cải thiện responsiveness thực tế, không chỉ làm source tree đẹp hơn.

### Task 11.1 — Benchmark sau migration

- **File liên quan:** toàn bộ module đã nêu; sử dụng cùng fixture và scenario của Phase 0.
- **Scenario tối thiểu:**
  1. Mở project nhỏ/trung bình/lớn.
  2. Project có nhiều file và nested directories.
  3. Burst tạo/sửa/xóa/rename nhiều file.
  4. Save file liên tục trong khi File Explorer mở.
  5. Git status nhiều file staged/unstaged.
  6. Repository có remote và remote fetch.
  7. Quick Open query lặp nhanh.
  8. Git history lớn.
  9. Nhiều terminal session và process inspection.
  10. Start/stop Debug adapter và preLaunchTask.
  11. Mở/reload Design page và thay đổi TSX.
- **Metric:** FPS/frame time (p50/p95), dropped frames, long tasks, React commit time/count, Main CPU, Renderer CPU, Code Server CPU, event-loop delay, memory/heap, number of watchers, Git command count, request count, tree hydration latency, terminal output latency.
- **Acceptance:** so sánh baseline theo cùng máy, cùng dataset, cùng thao tác; ghi rõ metric không cải thiện hoặc regression thay vì kết luận chủ quan.

### Task 11.2 — Resource/lifecycle hardening

- **File liên quan:** `bootstrap/container.ts`, `bootstrap/server.ts`, watcher/scheduler/terminal/debug/design runtime.
- **Công việc:**
  1. Test server restart, renderer reload, window close, project switch, workspace switch và network interruption.
  2. Kiểm tra watcher count/FD/process count sau nhiều vòng open/close.
  3. Kiểm tra timer/interval không tiếp tục khi không có consumer.
  4. Kiểm tra SSE/WS reconnect, stale session và authorization expiry.
  5. Kiểm tra graceful shutdown trong lúc Git sync, terminal command, Debug task và Design compile đang chạy.
- **Acceptance:** không leak watcher, child process, socket, timer hoặc listener.

### Task 11.3 — Security regression

- **File liên quan:** `ProjectPathAccessAdapter`, `PathAccessPort`, tất cả controller mới, WS gateways, Design render endpoint, terminal/debug APIs.
- **Công việc:**
  1. Path traversal, symlink escape, sensitive files, worktree outside roots.
  2. SSE/WS cross-project authorization và token/ticket leakage.
  3. Shell argument injection/branch ref validation/process PID ownership.
  4. Save As one-time path grant.
  5. Design page/asset path traversal.
  6. Terminal cwd/environment permissions và process kill authorization.
- **Acceptance:** test bảo mật pass; không nới global path access để thuận tiện migration.

### Task 11.4 — Documentation và final ownership map

- **File liên quan:** code server architecture docs, Code UI IPC/API docs, Main IPC docs.
- **Công việc:**
  1. Cập nhật architecture overview và sequence diagrams.
  2. Cập nhật API/event contracts.
  3. Ghi rõ IPC nào còn tồn tại và vì sao.
  4. Ghi rõ process ownership: Main, Code Server, Agent Runtime, Backup Runtime.
  5. Xóa tài liệu/channel đã obsolete.
- **Acceptance:** developer mới biết chức năng nào thuộc Main/Server/Renderer mà không cần đọc toàn bộ implementation.

---

## 6. Mapping file cũ → file mới

> Bảng này thể hiện hướng di chuyển chính. Tên đích là đề xuất; khi thực thi phải kiểm tra naming convention hiện có và tránh tạo file trùng trách nhiệm.

| Hiện tại | Đích đề xuất | Hành động |
|---|---|---|
| [Main] `ipc/fs.handlers.ts` — chokidar directory/file watchers | [Server] `infrastructure/filesystem/chokidar-watcher.adapter.ts` + `application/services/fs/file-watcher.service.ts` | Tách adapter/runtime khỏi IPC; chuyển watcher ownership |
| [Main] Git metadata watcher trong `ipc/fs.handlers.ts` | [Server] `infrastructure/filesystem/chokidar-watcher.adapter.ts` hoặc `infrastructure/git/git-metadata-watcher.adapter.ts` | Gộp Git invalidation vào watcher service |
| [UI] `shared/ipc/watch.ipc.ts` | [UI] `shared/services/code-events.client.ts` | Thay IPC subscription bằng authenticated SSE client |
| [UI] `features/file-explorer/components/FileExplorer.tsx` watcher calls | [UI] Code events client subscription | UI giữ invalidation/render, không tạo watcher |
| [UI] `app/layout/FooterBar.tsx` watcher + Git polling | [UI] shared Git snapshot store/client | Subscribe server snapshot |
| [UI] `features/debug/components/Debug.tsx` config watch | [UI] Code events client | Subscribe path change event |
| [UI] `Code.tsx` recursive `scanDirectory()` | [Server] `GET /fs/tree` hiện có | Thay tuần tự nhiều request bằng tree endpoint |
| [Main] `fs:replace-all` | [Server] `application/services/fs/replace-all.service.ts` + FS API | Chuyển sync bulk I/O sang async service |
| [Main] `fs:validate-paths` | [Server] path validation use case + FS API | Batch async validation |
| [UI] `features/search/components/Search.tsx` | Code API Replace All endpoint | Giữ search UI, chuyển replace engine |
| [UI] `QuickOpenModal.tsx` fuzzy score | [Server] `application/services/fs/quick-open.service.ts` | Backend ranking; UI giữ navigation/render |
| [UI] `useGitFileStatus.ts` | [Server] `GitSnapshotService`; [UI] snapshot store | Bỏ polling và parsing trùng |
| [UI] `FooterBar.tsx` Git polling | Git snapshot subscription | Bỏ poll độc lập |
| [UI] `ScopeBlocks.tsx` fetch timer | `GitRefreshSchedulerService` | Bỏ remote fetch timer ở Renderer |
| [UI] `graph.util.ts` / `useGitGraph.ts` | [Server] Git history/graph service hoặc worker | Chuyển lane algorithm chỉ khi benchmark cần |
| [Main] advanced Git handlers trong `ipc/git.handlers.ts` | [Server] Git Branch/Worktree/BranchSync use cases | Bổ sung API còn thiếu |
| [Main] `ipc/terminal.handlers.ts` | [Server] Terminal Application + `NodePtyAdapter` + WS gateway | Chuyển PTY/process/history |
| [UI] `Terminal.tsx` | Giữ Renderer + Terminal API/WS client | Giữ xterm/DOM/keyboard/fit |
| [UI] `WorkspaceViews.tsx` | Giữ Renderer; gọi Terminal API | Giữ view/tab state |
| [UI] Agent `run-command.executor.ts`/`handler.ts` | Terminal/command runtime API | Không vòng qua Main IPC |
| [Main] `ipc/debug.handlers.ts` | [Server] Debug Application + Infrastructure adapters + WS | Chuyển task/process/DAP transport |
| [UI] `debug.store.ts` | Giữ UI/DAP client state; thay transport | Không chuyển breakpoint/React state lên server |
| [Main] `DesignStorage.ts` | [Server] `infrastructure/design/design-file-storage.adapter.ts` | Giữ format/data path tương thích |
| [Main] `ipc/design.handlers.ts` compile logic | [Server] `esbuild-page-compiler.adapter.ts` + Design Compiler Service | Chuyển esbuild/PostCSS/Tailwind |
| [UI] `design.store.ts` | Design HTTP API client | Giữ UI state |
| [UI] `DesignCard.tsx` | Giữ card/protocol URL hoặc đổi bridge theo compatibility | Không chuyển DOM/design UI |
| [Main] `phantoma-design://` protocol handler | Giữ Main; proxy tới Code Server render API | Native protocol bắt buộc ở Main |
| [Main] `server-spawner.ts` | Giữ | Owner của Code Server Utility Process |

---

## 7. Những phần KHÔNG chuyển khỏi Renderer/Electron Main

### 7.1. Bắt buộc giữ ở Renderer

| Capability | Lý do |
|---|---|
| React rendering, DOM, component lifecycle | Chỉ tồn tại trong Chromium Renderer |
| Monaco/editor model, cursor, selection, undo/redo, dirty buffer | Là trạng thái tương tác trực tiếp và chưa lưu |
| File Explorer tree rendering, expand/collapse, selection | UI state; server chỉ cung cấp tree/read model |
| Keyboard/mouse/drag-drop/context menu | Input/UI |
| xterm.js, terminal fit/scroll/selection/render | UI emulator; server chỉ cung cấp PTY stream |
| Debug panel, breakpoint UI, call stack/variables/watch UI | UI state và presentation; runtime process chuyển server |
| Design canvas, node/edge, zoom, drag/selection | DOM/canvas geometry và interaction |
| `getBoundingClientRect`, `ResizeObserver`, `IntersectionObserver`, `MutationObserver` dùng cho layout, `requestAnimationFrame` geometry | Phụ thuộc viewport/DOM |
| BrowserView layout synchronization/overlay geometry | Kích thước/vị trí cần lấy từ Renderer; actual WebContentsView vẫn Main |

### 7.2. Bắt buộc giữ ở Electron Main

| Capability | Lý do |
|---|---|
| BrowserWindow, window lifecycle, tray | Electron API |
| Native open/save dialog | OS/Electron dialog; sau khi chọn có thể cấp path grant cho server |
| `shell.openPath`, `shell.openExternal` | Native OS integration |
| BrowserView/WebContentsView, session/cookie/partition | Electron/Chromium API |
| Electron custom protocol registration | Electron protocol API; handler có thể proxy render payload tới server |
| Native certificate install hoặc OS permission | Phụ thuộc hệ điều hành/Electron, không phải Code Server domain logic |
| Server process spawn/stop (`server-spawner.ts`) | Main quản lý vòng đời Utility Process |

### 7.3. Không nhập chung vào Code Server trong migration này

Các file Main sau là ứng viên cho service riêng, nhưng **không nên đưa vào Code Server chỉ để giảm FPS** nếu chúng không thuộc Code capability:

- `ipc/backup.handlers.ts`: Backup Runtime/Backup Service.
- `ipc/agent-tool.handlers.ts`, `agent-tool-run.ts`, `agent-tool-opencode-run.ts`, `agent-tool-sessions.ts`, `agent-tool-session-probe.ts`, `agent-tool-usage.ts`: Agent Runtime.
- `ipc/sql-viewer.handlers.ts`: Data/SQL Viewer capability.

Ngoại lệ: Code module có Agent run-command consumer đang sử dụng Terminal; consumer này cần migrate cùng Terminal ở Phase 7. Điều đó không có nghĩa toàn bộ Agent Runtime phải nhập vào Code Server.

---

## 8. Quy tắc hiệu năng bắt buộc

### 8.1. Watcher và event batching

- Một canonical root chỉ có một Chokidar watcher shared trong Code Server process.
- Subscriber không sở hữu watcher vật lý; subscriber chỉ tạo reference.
- Debounce/batching phải nằm ở server; UI chỉ coalesce thêm nếu phục vụ presentation.
- Không gửi nội dung file qua watcher event.
- Event overflow phải kích hoạt targeted/full rescan thay vì queue vô hạn.
- Watcher event từ thao tác ghi của chính server phải được dedupe với explicit invalidate.

### 8.2. Git snapshot và command deduplication

- Một repository chỉ có một status snapshot refresh đang chạy.
- Một repository chỉ có một remote fetch đang chạy.
- Không để component tự tạo `setInterval()` gọi Git command.
- Thao tác Git mutation phải invalidate snapshot sau khi hoàn tất.
- Remote fetch phải có backoff khi network lỗi và không chạy khi không cần thiết.
- Cache key phải canonicalize repository/worktree root; không dùng raw path có thể tạo cache entry trùng.

### 8.3. Renderer update policy

- Không set state toàn bộ project tree cho một file change nhỏ.
- Không parse lại Git status string trong nhiều component.
- Không fuzzy-score toàn bộ file list trên mỗi keypress.
- Không render toàn bộ tree/history khi có thể virtualize.
- UI event handling/geometry vẫn chạy ở Renderer nhưng không được làm công việc filesystem/Git/CPU nặng đồng bộ.

### 8.4. Worker/process policy

- Server-side CPU-heavy không đồng nghĩa với free FPS nếu vẫn block Code Server event loop.
- Chỉ tạo worker/process sau khi đo event-loop delay và runtime cost.
- Dùng worker pool giới hạn concurrency; không spawn worker cho mỗi request.
- Worker phải có timeout, cancellation, max queue và dispose.
- Worker không được tự truy cập project path mà bỏ qua PathAccessPort/authorization layer.

---

## 9. Security, compatibility và rủi ro

| Rủi ro | Mức | Biện pháp bắt buộc |
|---|---|---|
| Chuyển FS sang Server nhưng bypass `ProjectPathAccessAdapter` | Critical | Mọi write/read/watch phải đi qua PathAccessPort; Save As ngoài project dùng one-time native dialog grant |
| Watcher theo dõi đường dẫn không thuộc project/worktree | High | Canonical root validation, symlink policy và subscription authorization |
| EventSource không gửi được Bearer header | High | Fetch SSE streaming hoặc short-lived ticket; không để token dài hạn trên URL |
| `.git` worktree file bị xử lý như directory | High | Resolve `gitdir:` và test fixture worktree |
| Duplicate Git fetch/status do cả scheduler và manual action | High | Singleflight, per-root lock, mutation invalidation |
| `node-pty` không load trong Utility Process | Critical | Packaging spike trước khi migrate Terminal; xác minh native ABI/build |
| PTY orphan khi Code Server/Main dừng | Critical | Container dispose, process ownership, graceful shutdown/forced timeout policy |
| WS không xác thực hoặc đoán được session ID | Critical | Authenticated ticket, origin check, owner binding, session authorization |
| DAP adapter path sai trong packaged app | High | Resource resolver cho dev/production, smoke test package thật |
| Design project ID khác Main ProjectStorage | High | Audit identity mapping; giữ data path/format trước khi migration |
| Design compile làm block server | High | Cache; worker/subprocess nếu benchmark cần; timeout/queue |
| Xóa IPC còn dùng ở module khác | Critical | Repo-wide callsite audit và staged removal |
| API payload đổi ngầm | High | Freeze contract, adapter/DTO compatibility, regression tests |
| Đưa quá nhiều xử lý vào server event loop | High | Worker/async concurrency và event-loop benchmark |

---

## 10. Checklist thực thi cho Developer/Agent

### 10.1. Architecture và ownership

- [ ] Code Server tiếp tục là local Utility Process; không thiết kế thành remote cloud server ngoài scope.
- [ ] `bootstrap/container.ts` sở hữu watcher/scheduler/PTY/debug/compiler resources và dispose.
- [ ] API controller không import Electron API.
- [ ] Application không import chokidar/node-pty/esbuild/Express/Node fs concrete implementation.
- [ ] Infrastructure adapter implement port; không biết React/Renderer.
- [ ] Renderer không tự quản lý filesystem/Git/PTY watcher/runtime.
- [ ] Electron Main chỉ còn native capability và Code Server process/protocol bridge.

### 10.2. Filesystem và watcher

- [ ] Directory watcher chuyển khỏi Main.
- [ ] Git metadata watcher chuyển khỏi Main.
- [ ] Reference counting theo canonical root.
- [ ] Debounce/batch/dedupe/overflow handling ở Server.
- [ ] SSE disconnect cleanup và reconnect semantics.
- [ ] Dirty editor buffer không bị overwrite.
- [ ] `.git` directory và worktree `.git` file đều hoạt động.
- [ ] Path authorization không bị nới lỏng.
- [ ] Replace All async, validate paths async.
- [ ] Save As ngoài project dùng explicit grant.

### 10.3. Git

- [ ] Không còn Git status polling lặp ở component đã migrate.
- [ ] Không còn remote fetch timer trong `ScopeBlocks`.
- [ ] Một snapshot refresh in-flight/repo.
- [ ] Một remote fetch in-flight/repo.
- [ ] Advanced branch/worktree/sync API có progress/cancel.
- [ ] UI Git actions không còn gọi Main IPC đã migrate.
- [ ] Git snapshot giữ đủ field mà FooterBar/File Explorer/Session UI cần.

### 10.4. Tree/Search/Graph

- [ ] Initial tree hydration tận dụng `/fs/tree`.
- [ ] Tree depth/exclude semantics không regress.
- [ ] Quick Open fuzzy ranking chuyển server nếu benchmark chứng minh cần.
- [ ] Git graph calculation chỉ chuyển nếu profiling có lợi.
- [ ] Renderer vẫn giữ rendering, virtualized list, selection, keyboard.

### 10.5. Terminal/Debug/Design

- [ ] node-pty packaging spike pass.
- [ ] Terminal sử dụng WebSocket stream, không HTTP-per-keystroke.
- [ ] Process inspection có cadence/concurrency hợp lý.
- [ ] Terminal history migration không mất dữ liệu.
- [ ] Debug launch/task/adapter process chuyển server.
- [ ] DAP WS session authenticated/isolated.
- [ ] Design data path/project identity giữ tương thích.
- [ ] Design compile cache và worker policy có benchmark.
- [ ] Electron protocol bridge vẫn hoạt động.

### 10.6. Cleanup/quality

- [ ] Không xóa IPC trước repo-wide grep.
- [ ] Main fs handler vẫn giữ native shell/cert/dialog bridge cần thiết.
- [ ] Backup/Agent Runtime không bị nhập vào Code Server tùy tiện.
- [ ] Build/test/typecheck dùng đúng script của monorepo đã xác minh.
- [ ] Không thêm abstraction/folder/file chỉ để đồng đều cây thư mục.
- [ ] Không đổi API/event/storage contract ngoài task được duyệt.
- [ ] Không format lại vùng code không liên quan.
- [ ] Không thêm comment không cần thiết.

---

## 11. Lệnh kiểm tra sau migration

> Các lệnh dưới đây là mẫu audit bằng `rg`; điều chỉnh working directory/prefix theo monorepo thật. Chúng không thay thế test/build.

```bash
# Tìm watcher IPC cũ trên toàn repository
rg -n "fs:watch-dir|fs:unwatch-dir|fs:watch-file|fs:unwatch-file" .

# Tìm Replace All / path validation IPC cũ
rg -n "fs:replace-all|fs:validate-paths|replaceAll\(|validatePaths\(" .

# Tìm Code UI còn gọi Git Main IPC
rg -n "gitIpc\.|git:[a-z-]+" src/renderer src/electron 2>/dev/null

# Tìm polling Git còn nằm trong React components/hooks
rg -n "setInterval|git\.status\(|git\.fetch\(|remoteDiff\(" path/to/Code-UI

# Tìm Chokidar còn nằm trong Electron Main
rg -n "chokidar|startWatching\(|startWatchingFile\(" path/to/electron-main

# Tìm node-pty / terminal process ownership
rg -n "node-pty|activePTYs|pollTerminalProcesses" path/to/electron-main path/to/code-server

# Tìm Debug process/DAP socket còn nằm trong Main
rg -n "dapDebugServer|debug:spawn|debug:launch-adapter|net\.createConnection|spawn\(" path/to/electron-main/ipc/debug.handlers.ts

# Tìm compiler còn nằm trong Main
rg -n "esbuild|postcss|tailwindcss|compilePage" path/to/electron-main

# Application không import concrete infrastructure/runtime adapter
rg -n "chokidar|node-pty|child_process|node:fs|from ['\"]express|esbuild|postcss" path/to/code-server/src/application

# API không import Electron/Renderer implementation
rg -n "electron|ipcMain|BrowserWindow|WebContents|@renderer" path/to/code-server/src/api
```

Lệnh cuối và các pattern path cần điều chỉnh nếu project alias hoặc folder convention khác. Mục tiêu là kiểm tra dependency direction, không phải bắt buộc mọi chuỗi match đều lỗi.

---

## 12. Definition of Done (DoD)

### 12.1. Functional DoD

- [ ] File Explorer nhận add/change/remove/rename từ Code Server watcher.
- [ ] Git index/HEAD/ref changes cập nhật Git snapshot đúng.
- [ ] FooterBar, File Explorer, ScopeBlocks và Git status consumers dùng chung snapshot/subscription.
- [ ] Replace All và validate paths hoạt động qua Code Server.
- [ ] Save As qua native dialog hoạt động cả trong/ngoài project theo authorization grant.
- [ ] Initial tree hydration hoạt động qua `/fs/tree`.
- [ ] Quick Open trả kết quả tương đương khi chuyển ranking.
- [ ] Branch/worktree/synchronization operations hoạt động qua Code Server.
- [ ] Terminal PTY/data/history/process info hoạt động qua Code Server.
- [ ] Debug launch/tasks/adapter/DAP hoạt động qua Code Server.
- [ ] Design CRUD/compile/render hoạt động qua Code Server; protocol Electron vẫn tương thích.
- [ ] IPC cũ được gỡ có kiểm soát; không phá module ngoài Code.

### 12.2. Architecture DoD

- [ ] Code Server Container tạo và dispose mọi stateful resource được chuyển.
- [ ] Application chỉ phụ thuộc ports/domain.
- [ ] Infrastructure giữ Chokidar/node-pty/process/compiler implementation.
- [ ] API Controller/Gateway chỉ làm transport adapter.
- [ ] Renderer không còn watcher/Git scheduler/PTY runtime/Debug adapter process/Design compiler.
- [ ] Electron Main không còn Chokidar watcher, Replace All sync I/O, Git engine Code, PTY runtime, Debug process/DAP socket và Design compiler.
- [ ] Electron Main vẫn giữ BrowserWindow/dialog/shell/session/WebContentsView/protocol/native integration.

### 12.3. Performance DoD

- [ ] Có so sánh baseline/post-migration cùng fixture và thao tác.
- [ ] Không còn Git polling/fetch trùng trong consumer đã migrate.
- [ ] Một watcher vật lý trên mỗi canonical root trong server process.
- [ ] Burst filesystem event được batch và không gây full-tree refresh không cần thiết.
- [ ] Initial tree scan giảm số request so với `listDir()` recursion.
- [ ] Renderer long tasks và React re-render liên quan đến filesystem/Git giảm trong scenario kiểm thử.
- [ ] Main event-loop contention giảm khi watcher/replace/PTY/Debug/Design workload được chuyển.
- [ ] Code Server event-loop delay không tăng vượt ngưỡng thống nhất; CPU-bound job nặng được chuyển sang worker/process khi cần.
- [ ] Không có regression FPS/frame time nghiêm trọng trong editor/terminal/design interactions.

### 12.4. Security/Reliability DoD

- [ ] Path authorization/symlink/path traversal tests pass.
- [ ] SSE/WS authentication và cross-session isolation pass.
- [ ] No orphan watcher/PTY/debug process/worker/socket/timer sau shutdown.
- [ ] Terminal history và Design data không mất sau upgrade.
- [ ] Build/package trên các OS được hỗ trợ pass, đặc biệt `node-pty` native module.
- [ ] Regression smoke tests hoàn tất.

---

## 13. Các điểm cần xác minh trước khi Executor bắt đầu

1. **Code API client:** archive Code UI không chứa implementation đầy đủ của `@renderer/api/code/code.api`; cần xác định cách thêm HTTP/SSE/WS methods và auth headers.
2. **Monorepo callsites:** các archive là module/package subset; mọi thao tác xóa IPC phải tìm consumer trên toàn repo.
3. **Package dependency:** xác nhận Chokidar, `node-pty`, `ws`, esbuild, PostCSS, Tailwind và package native build ở từng package.
4. **Utility Process runtime:** xác nhận native module load và child process spawn trên Windows/macOS/Linux theo packaging thật.
5. **HTTP/WS listener:** Code Server hiện dùng `app.listen()`; cần đổi sang `http.createServer(app)` nếu WS gateway dùng chung port.
6. **SSE auth:** cần lựa chọn fetch-stream hoặc one-time ticket tương thích auth middleware; không đặt token dài hạn trong URL.
7. **Path grants:** Save As ngoài project cần cơ chế cấp quyền một lần từ native dialog; không được bỏ `withinProject` validation.
8. **Tree contract:** `TreeNode` hiện không nhất thiết có path đầy đủ; map path và depth/exclude cần xác nhận.
9. **File watcher service dormant:** archive chưa thấy caller của `watchFile()`; xác minh full repo trước khi port hoặc xóa.
10. **Git response contracts:** Git IPC handler có thể chứa behavior không trùng API hiện có; cần port theo test/behavior chứ không chỉ gọi endpoint gần giống.
11. **Terminal history root:** Main dùng `app.getPath('userData')/terminal-history`; cần quyết định server dataDir và migration path.
12. **Debug resources:** path `resources/js-debug/.../dapDebugServer.js` phải resolve chính xác ở packaged Code Server Utility Process.
13. **Design identity:** Main ProjectStorage slug/ID phải đối chiếu Code Server project/worktree identity.
14. **Design protocol security:** protocol handler cần bridge auth và path validation nếu render endpoint chuyển sang server.
15. **Performance threshold:** cần thống nhất ngưỡng FPS/frame time/event-loop delay trước khi đánh giá thành công; không đặt mục tiêu phần trăm thiếu baseline.

---

## 14. Thứ tự triển khai khuyến nghị và phạm vi release

| Release | Phase | Nội dung | Giá trị chính |
|---|---|---|---|
| R0 — Audit | Phase 0 | Callsite, contract, benchmark, dependencies | Giảm rủi ro migration |
| R1 — Watcher foundation | Phase 1–2 | Server watcher + SSE + File Explorer/FooterBar/Debug config subscriptions | Giảm Main workload và duplicate watcher |
| R2 — Filesystem/Git hot path | Phase 3–4 | Tree API, Replace All, validation, Git snapshot/scheduler | Giảm I/O sync, request/polling và Git command trùng |
| R3 — Git operations | Phase 5–6 | Worktree/branch sync, Quick Open, Graph decision | Giảm Main IPC và Renderer compute |
| R4 — Runtime services | Phase 7–8 | Terminal PTY + Debug runtime | Tách process-heavy workload khỏi Main |
| R5 — Design + cleanup | Phase 9–11 | Design compiler/storage, Main cleanup, performance/security verification | Hoàn thiện ownership và DoD |

**Thứ tự ưu tiên nếu cần tối đa hóa hiệu quả trước:** Phase 1 → Phase 2 → Phase 4 → Phase 3 → Phase 5 → Phase 6 → Phase 7 → Phase 8 → Phase 9. Phase 0 vẫn phải thực hiện trước khi code migration; bảng thứ tự này chỉ nói về ưu tiên sau audit.

---

## 15. Kết luận kiến trúc

Kiến trúc đích không phải “đẩy tất cả sang một server rồi để server làm mọi thứ”. Kiến trúc đích là phân chia ownership chính xác:

- **Renderer:** UI, DOM, editor buffer, xterm, Debug panel, Design canvas và mọi tương tác cần viewport.
- **Electron Main:** native OS/Electron APIs, window/session/protocol và lifecycle Code Server process.
- **Code Server Application:** filesystem/Git/project/search/terminal/debug/design use cases và scheduling.
- **Code Server Infrastructure:** Chokidar, filesystem adapter, Git CLI, node-pty, process inspection, DAP socket, Design storage/compiler.
- **Worker/subprocess:** chỉ nhận CPU-heavy hoặc workload cần isolation đã được benchmark xác nhận.

Hai mục tiêu phải đạt song song: **giảm công việc không cần thiết trong Renderer/Main** và **không biến Code Server thành một event loop mới bị nghẽn**. Vì vậy, watcher batching, Git snapshot deduplication, async I/O, bounded concurrency, cache, lifecycle cleanup và benchmark là một phần bắt buộc của migration — không phải tối ưu bổ sung sau này.
