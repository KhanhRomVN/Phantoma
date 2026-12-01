# PLAN — Restructure + Clean Code (Emulate UI + Agent Tools)

> Giai đoạn 1 — Lập kế hoạch. Planner không sửa source code.
> Phạm vi: toàn bộ module `Emulate/` trong `Emulate.zip`. `Code.zip` là chuẩn đối chiếu về structure, naming, public exports và Agent Tools.
> Mục tiêu: kế hoạch có thể giao Executor thực hiện theo task nhỏ, kiểm chứng được và rollback được. Không đổi hành vi, UI, protocol hoặc contract trong các phase chỉ di chuyển/tách file.
> Nguồn quét: Emulate.zip (194 entries, 192 TS/TSX, 32,851 dòng ước tính). Ngày lập: 2026-12-01.

## 0. Tóm tắt

- **Quy mô:** 194 entries; 192 file `.ts/.tsx`; khoảng 32,851 dòng TS/TSX.
- **Hiện trạng:** file được chia theo technical layer ở root (`components`, `constants`, `executors`, `handler`, `hooks`, `parsers`, `prompts`, `renderers`, `services`, `stores`, `types`, `utils`, `workers`), khác với Code (`app/`, `agent/`, `features/<domain>/`, `shared/`).
- **Domain chính:** Targets, Network Inspector, Fuzzer, Reports; kèm app shell, Agent Tools, prompts và runtime services.
- **Điểm nóng:** `RequestTable.tsx` 1391 dòng; `TargetModal.tsx` 1243; Fuzzer `RequestPanel/index.tsx` 1065; `useNetworkEvents.ts` 929; `Emulate.tsx` 911.
- **Static scan:** 116 `any` occurrences / 40 files; 122 `console.*` / 32 files; 82 `window` / 29 files; 3 fetch / 2 files; 106 `useEffect` / 32 files.
- **Mục tiêu:** `Emulate.tsx` + `emulate.module.ts` ở root; `app/` composition; `agent/` theo Code; `features/targets`, `features/network-inspector`, `features/fuzzer`, `features/reports`; `shared/` cho API/runtime/infrastructure/contracts dùng chung.
- **Nguyên tắc:** file thường kebab-case; React component PascalCase; module `<name>.module.ts`; store `<domain>.store.ts`; service `<domain>.service.ts`; types `<domain>.types.ts`. Không tạo folder rỗng hoặc folder hình thức.

## 1. Hiện trạng

### 1.1 Cây thư mục hiện tại — đầy đủ theo ZIP

```text
Emulate/
├── components/
│   ├── EmulatePanel/
│   │   └── index.tsx
│   ├── TargetListPanel/
│   │   ├── LaunchTargetModal/
│   │   │   ├── CliInfoPanel.tsx
│   │   │   ├── LaunchTargetModal.tsx
│   │   │   ├── MethodPanel.tsx
│   │   │   ├── MobileInfoPanel.tsx
│   │   │   ├── ProfilePicker.tsx
│   │   │   └── TargetPanel.tsx
│   │   ├── index.tsx
│   │   ├── MobileDeviceCard.tsx
│   │   ├── RunningOptionTargetModal.tsx
│   │   ├── TargetCard.tsx
│   │   └── TargetModal.tsx
│   ├── WorkspacePanel/
│   │   ├── Code/
│   │   │   └── index.tsx
│   │   ├── Fuzzer/
│   │   │   ├── WorkspacePanel/
│   │   │   │   └── RequestPanel/
│   │   │   │       ├── modal/
│   │   │   │       │   ├── PayloadPreviewModal.tsx
│   │   │   │       │   ├── PayloadValueModal.tsx
│   │   │   │       │   ├── ProgressModal.tsx
│   │   │   │       │   └── ResultsModal.tsx
│   │   │   │       ├── TabContent/
│   │   │   │       │   ├── BodyTab.tsx
│   │   │   │       │   ├── HeaderTab.tsx
│   │   │   │       │   ├── HistoryTab.tsx
│   │   │   │       │   ├── ParamTab.tsx
│   │   │   │       │   └── PayloadTab.tsx
│   │   │   │       ├── index.tsx
│   │   │   │       └── RequestBar.tsx
│   │   │   ├── fuzzer.html
│   │   │   ├── index.tsx
│   │   │   └── RequestList.tsx
│   │   ├── Home/
│   │   │   ├── RequestDetail/
│   │   │   │   ├── Body.tsx
│   │   │   │   ├── Headers.tsx
│   │   │   │   ├── Network.tsx
│   │   │   │   └── Values.tsx
│   │   │   ├── FilterPanel.tsx
│   │   │   ├── Home.tsx
│   │   │   ├── requestColumns.ts
│   │   │   ├── RequestTable.tsx
│   │   │   ├── RequestToolbar.tsx
│   │   │   └── WebSocketUI.tsx
│   │   ├── Log/
│   │   │   └── index.tsx
│   │   ├── Report/
│   │   │   ├── index.tsx
│   │   │   ├── ReportCard.tsx
│   │   │   ├── ReportListPanel.tsx
│   │   │   └── ReportViewPanel.tsx
│   │   ├── Resources/
│   │   │   ├── index.tsx
│   │   │   ├── ResourceList.tsx
│   │   │   └── ResourcePreview.tsx
│   │   ├── Source/
│   │   │   ├── FileContentSection.tsx
│   │   │   ├── FileExplorePanel.tsx
│   │   │   └── index.tsx
│   │   └── index.tsx
│   └── FooterBar.tsx
├── constants/
│   ├── defaults.ts
│   ├── index.ts
│   ├── launch-platforms.ts
│   ├── methods.ts
│   ├── platforms.ts
│   ├── resource.ts
│   ├── status.ts
│   ├── tag-registry.ts
│   └── tools.ts
├── dto/
│   └── emulate.dto.ts
├── executors/
│   ├── ApplyFilterExecutor.ts
│   ├── CreateReportExecutor.ts
│   ├── DeleteFuzzerExecutor.ts
│   ├── GetFuzzerDetailExecutor.ts
│   ├── GetHttpsDetailExecutor.ts
│   ├── GetResourceContentExecutor.ts
│   ├── GetSourceDetailExecutor.ts
│   ├── ListFuzzersExecutor.ts
│   ├── ListHostsExecutor.ts
│   ├── ListHttpsExecutor.ts
│   ├── ListReportsExecutor.ts
│   ├── ListResourcesExecutor.ts
│   ├── ListSourcesExecutor.ts
│   ├── ReadReportExecutor.ts
│   ├── RunFuzzerExecutor.ts
│   ├── SendToFuzzerExecutor.ts
│   ├── UpdateFuzzerContentExecutor.ts
│   └── UpdateReportExecutor.ts
├── handler/
│   └── UpdateFuzzerContentHandler.ts
├── hooks/
│   ├── useFuzzerPersistence.ts
│   ├── useHealthCheck.ts
│   ├── useNetworkEvents.ts
│   ├── useNetworkWorker.ts
│   ├── usePaginatedRequests.ts
│   ├── useRequestFilter.ts
│   └── useTargetData.ts
├── parsers/
│   ├── ApplyFilterParser.ts
│   ├── CreateReportParser.ts
│   ├── DeleteFuzzerParser.ts
│   ├── GetFuzzerDetailParser.ts
│   ├── GetHttpsDetailParser.ts
│   ├── GetResourceContentParser.ts
│   ├── GetSourceDetailParser.ts
│   ├── ListFuzzersParser.ts
│   ├── ListHostsParser.ts
│   ├── ListHttpsParser.ts
│   ├── ListReportsParser.ts
│   ├── ListResourcesParser.ts
│   ├── ListSourcesParser.ts
│   ├── ReadReportParser.ts
│   ├── RunFuzzerParser.ts
│   ├── SendToFuzzerParser.ts
│   ├── UpdateFuzzerContentParser.ts
│   └── UpdateReportParser.ts
├── prompts/
│   ├── executor/
│   │   ├── config.ts
│   │   ├── constraints.ts
│   │   ├── example.ts
│   │   ├── identity.ts
│   │   ├── index.ts
│   │   ├── system-context.ts
│   │   ├── tool-format-reminder.ts
│   │   ├── tool-validation.ts
│   │   ├── tools-reference.ts
│   │   ├── types.ts
│   │   └── workflow.ts
│   ├── filter-agent/
│   │   ├── config.ts
│   │   ├── constraints.ts
│   │   ├── examples.ts
│   │   ├── filter-context.ts
│   │   ├── identity.ts
│   │   ├── index.ts
│   │   ├── system-context.ts
│   │   ├── tool-validation.ts
│   │   ├── tools-reference.ts
│   │   ├── traffic-context.ts
│   │   └── workflow.ts
│   ├── orchestrator/
│   │   ├── config.ts
│   │   ├── constraints.ts
│   │   ├── example.ts
│   │   ├── identity.ts
│   │   ├── index.ts
│   │   ├── system-context.ts
│   │   ├── tool-format-reminder.ts
│   │   ├── tool-validation.ts
│   │   ├── tools-reference.ts
│   │   ├── types.ts
│   │   └── workflow.ts
│   └── AGENT_NAMING.md
├── renderers/
│   ├── shared/
│   │   └── http-render.utils.tsx
│   ├── ApplyFilterRenderer.tsx
│   ├── CreateReportRenderer.tsx
│   ├── DeleteFuzzerRenderer.tsx
│   ├── GetFuzzerDetailRenderer.tsx
│   ├── GetHttpsDetailRenderer.tsx
│   ├── GetResourceContentRenderer.tsx
│   ├── GetSourceDetailRenderer.tsx
│   ├── ListFuzzersRenderer.tsx
│   ├── ListHostsRenderer.tsx
│   ├── ListHttpsRenderer.tsx
│   ├── ListReportsRenderer.tsx
│   ├── ListResourcesRenderer.tsx
│   ├── ListSourcesRenderer.tsx
│   ├── ReadReportRenderer.tsx
│   ├── RunFuzzerRenderer.tsx
│   ├── SendToFuzzerRenderer.tsx
│   ├── UpdateFuzzerContentRenderer.tsx
│   └── UpdateReportRenderer.tsx
├── services/
│   ├── emulate-api.service.ts
│   ├── emulate-base-url.ts
│   ├── emulate-context.service.ts
│   ├── logcat.service.ts
│   ├── report-file.service.ts
│   ├── runtime-api.service.ts
│   ├── runtime-ws-bridge.ts
│   └── secure-storage.service.ts
├── stores/
│   ├── filterStore.ts
│   ├── mobile-connection.store.ts
│   ├── networkStore.ts
│   ├── reportStore.ts
│   ├── timerStore.ts
│   └── websocketStore.ts
├── types/
│   ├── apps.ts
│   ├── filter.types.ts
│   ├── fuzzer.types.ts
│   ├── inspector.ts
│   ├── log.types.ts
│   ├── network.ts
│   ├── resource.types.ts
│   └── target.types.ts
├── utils/
│   ├── fuzzer-resolver.util.ts
│   ├── index.ts
│   ├── logger.util.ts
│   ├── network-event-parser.util.ts
│   ├── prettify.ts
│   ├── report-resolver.util.ts
│   ├── request-classifier.util.ts
│   ├── resource-items.util.ts
│   ├── source-files.util.ts
│   ├── source-tree.util.ts
│   ├── tool-result.util.ts
│   └── wasm-detector.util.ts
├── workers/
│   └── network.worker.ts
├── Emulate.tsx
└── EmulateModule.ts
```

### 1.2 Phân bố file theo thư mục hiện tại

| Thư mục | TS/TSX |
|---|---:|
| `./` | 2 |
| `components/` | 1 |
| `components/EmulatePanel/` | 1 |
| `components/TargetListPanel/` | 5 |
| `components/TargetListPanel/LaunchTargetModal/` | 6 |
| `components/WorkspacePanel/` | 1 |
| `components/WorkspacePanel/Code/` | 1 |
| `components/WorkspacePanel/Fuzzer/` | 2 |
| `components/WorkspacePanel/Fuzzer/WorkspacePanel/RequestPanel/` | 2 |
| `components/WorkspacePanel/Fuzzer/WorkspacePanel/RequestPanel/TabContent/` | 5 |
| `components/WorkspacePanel/Fuzzer/WorkspacePanel/RequestPanel/modal/` | 4 |
| `components/WorkspacePanel/Home/` | 6 |
| `components/WorkspacePanel/Home/RequestDetail/` | 4 |
| `components/WorkspacePanel/Log/` | 1 |
| `components/WorkspacePanel/Report/` | 4 |
| `components/WorkspacePanel/Resources/` | 3 |
| `components/WorkspacePanel/Source/` | 3 |
| `constants/` | 9 |
| `dto/` | 1 |
| `executors/` | 18 |
| `handler/` | 1 |
| `hooks/` | 7 |
| `parsers/` | 18 |
| `prompts/executor/` | 11 |
| `prompts/filter-agent/` | 11 |
| `prompts/orchestrator/` | 11 |
| `renderers/` | 18 |
| `renderers/shared/` | 1 |
| `services/` | 8 |
| `stores/` | 6 |
| `types/` | 8 |
| `utils/` | 12 |
| `workers/` | 1 |

### 1.3 Các file có kích thước lớn nhất

| Dòng ước tính | File |
|---:|---|
| 1391 | `components/WorkspacePanel/Home/RequestTable.tsx` |
| 1243 | `components/TargetListPanel/TargetModal.tsx` |
| 1065 | `components/WorkspacePanel/Fuzzer/WorkspacePanel/RequestPanel/index.tsx` |
| 929 | `hooks/useNetworkEvents.ts` |
| 911 | `Emulate.tsx` |
| 847 | `prompts/filter-agent/examples.ts` |
| 779 | `components/WorkspacePanel/Home/FilterPanel.tsx` |
| 758 | `components/WorkspacePanel/Fuzzer/WorkspacePanel/RequestPanel/modal/PayloadValueModal.tsx` |
| 728 | `components/WorkspacePanel/Fuzzer/WorkspacePanel/RequestPanel/TabContent/ParamTab.tsx` |
| 727 | `components/WorkspacePanel/Fuzzer/WorkspacePanel/RequestPanel/TabContent/HeaderTab.tsx` |
| 706 | `services/emulate-api.service.ts` |
| 671 | `components/TargetListPanel/index.tsx` |
| 668 | `components/WorkspacePanel/Home/Home.tsx` |
| 589 | `components/TargetListPanel/RunningOptionTargetModal.tsx` |
| 545 | `components/WorkspacePanel/Home/RequestDetail/Body.tsx` |
| 497 | `components/WorkspacePanel/Fuzzer/WorkspacePanel/RequestPanel/modal/PayloadPreviewModal.tsx` |
| 465 | `components/WorkspacePanel/Code/index.tsx` |
| 436 | `prompts/filter-agent/tools-reference.ts` |
| 436 | `components/WorkspacePanel/index.tsx` |
| 417 | `components/TargetListPanel/LaunchTargetModal/LaunchTargetModal.tsx` |

### 1.4 Static scan

| Chỉ số | Occurrences | Files |
|---|---:|---:|
| any | 116 | 40 |
| console | 122 | 32 |
| fetch | 3 | 2 |
| localStorage | 16 | 6 |
| window | 82 | 29 |
| useEffect | 106 | 32 |
| TODO/FIXME | 10 | 6 |

> Đây là grep tĩnh trên source trong ZIP. Cần phân loại theo ngữ cảnh; `window` có thể là browser API hợp lệ, `console` có thể là logging có chủ đích, `any` trong prompt/schema có thể ít rủi ro hơn `any` tại business boundary.

## 2. Vấn đề phát hiện

| ID | Mức | Khu vực | Nhận định | Hướng xử lý |
|---|---|---|---|---|
| E01 | Cao | Root structure | Domain và technical layers nằm ngang hàng ở root | Chuyển theo `app/`, `agent/`, `features/`, `shared/` |
| E02 | Cao | `Emulate.tsx` | 911 dòng, 13 effects; orchestration và composition đan xen | Giữ entry mỏng; tách state orchestration theo owner |
| E03 | Cao | Network Inspector | `useNetworkEvents.ts` 929 dòng, 20 `any`, 12 console calls | Tách subscription, parsing, normalization, state update |
| E04 | Cao | Request Table | `RequestTable.tsx` 1391 dòng | Tách table shell, row/cell, selection, pagination và toolbar |
| E05 | Cao | Targets | `TargetModal.tsx` 1243 dòng; TargetListPanel 671 dòng | Tách form, validation, platform sections và runtime operations |
| E06 | Cao | Fuzzer | RequestPanel 1065 dòng; nhiều tab/modal lớn; persistence hook 377 dòng | Tách editor, tabs, payload builder, execution và persistence |
| E07 | Trung bình | Agent Tools | Executors/parsers/renderers/handler đang nằm ở root riêng | Gom mỗi tool vào `agent/tools/<tool-name>/` theo Code |
| E08 | Cao | Runtime boundary | `RunFuzzerExecutor.ts` có fetch và localStorage | Đưa I/O về service; executor chỉ điều phối use case |
| E09 | Cao | State ownership | Stores nằm chung root, ownership không rõ | Chuyển store về feature sở hữu |
| E10 | Trung bình | Types/constants/utils | Shared và feature-specific bị trộn | Chuyển theo domain/import graph |
| E11 | Cao | Lifecycle | Worker/WebSocket/event listeners/effects cần audit | Kiểm tra create/terminate, subscribe/unsubscribe, cleanup |
| E12 | Trung bình | Naming | `EmulateModule.ts` khác convention `code.module.ts` | Đổi `emulate.module.ts`, giữ shim đến khi xác nhận importer |
| E13 | Trung bình | Logging | 122 `console.*` trên 32 file | Phân loại và chuẩn hóa logger, không xóa log vận hành |
| E14 | Trung bình | Type safety | 116 `any` trên 40 file | Ưu tiên event, worker, executor input/output |
| E15 | Trung bình | Contracts | DTO, domain model, runtime response cần phân định | Tách type theo boundary; không đổi wire contract |

## 3. Ranh giới feature và structure mục tiêu

### 3.1 Ownership

- **Targets:** target list/card/modal, mobile device, launch target, profile/method/platform selection, target data hook.
- **Network Inspector:** Home/RequestTable/RequestDetail, Resources, Source, Code, Log, network events, pagination/filter, worker, WebSocket/network stores.
- **Fuzzer:** request list/editor, tabs, payload modals, progress/results, execution, persistence, fuzzer types/utils.
- **Reports:** report list/card/view, file persistence/resolution, report store.
- **App:** module layout, Emulate panel, footer, root composition.
- **Agent:** prompts, tool registry, executor/parser/renderer/handler per tool.
- **Shared:** HTTP clients, runtime bridge, secure storage, context service, logger và contracts có nhiều consumer.

### 3.2 Cây thư mục mục tiêu

```text
Emulate/
├── Emulate.tsx
├── emulate.module.ts
├── index.ts
├── app/
│   ├── layout/
│   │   ├── EmulatePanel/
│   │   │   └── index.tsx
│   │   ├── WorkspacePanel.tsx
│   │   └── FooterBar.tsx
│   └── stores/
│       └── emulate.store.ts
├── agent/
│   ├── prompts/
│   │   ├── executor/
│   │   ├── filter-agent/
│   │   └── orchestrator/
│   ├── tools/
│   │   ├── apply-filter/
│   │   ├── create-report/
│   │   ├── delete-fuzzer/
│   │   ├── get-fuzzer-detail/
│   │   ├── get-https-detail/
│   │   ├── get-resource-content/
│   │   ├── get-source-detail/
│   │   ├── list-fuzzers/
│   │   ├── list-hosts/
│   │   ├── list-https/
│   │   ├── list-reports/
│   │   ├── list-resources/
│   │   ├── list-sources/
│   │   ├── read-report/
│   │   ├── run-fuzzer/
│   │   ├── send-to-fuzzer/
│   │   ├── update-fuzzer-content/
│   │   └── update-report/
│   └── tag-registry.ts
├── features/
│   ├── targets/
│   │   ├── components/
│   │   │   ├── TargetListPanel/
│   │   │   ├── TargetModal/
│   │   │   ├── TargetCard.tsx
│   │   │   ├── MobileDeviceCard.tsx
│   │   │   └── LaunchTargetModal/
│   │   ├── hooks/
│   │   ├── stores/
│   │   ├── services/
│   │   ├── types/
│   │   ├── constants/
│   │   └── index.ts
│   ├── network-inspector/
│   │   ├── components/
│   │   │   ├── Home/
│   │   │   │   ├── RequestTable/
│   │   │   │   └── RequestDetail/
│   │   │   ├── Resources/
│   │   │   ├── Source/
│   │   │   ├── Code/
│   │   │   └── Log/
│   │   ├── hooks/
│   │   ├── stores/
│   │   ├── workers/
│   │   ├── services/
│   │   ├── types/
│   │   ├── utils/
│   │   ├── constants/
│   │   └── index.ts
│   ├── fuzzer/
│   │   ├── components/
│   │   │   ├── FuzzerPanel/
│   │   │   └── RequestPanel/
│   │   │       ├── TabContent/
│   │   │       └── modals/
│   │   ├── hooks/
│   │   ├── stores/
│   │   ├── services/
│   │   ├── types/
│   │   ├── utils/
│   │   ├── assets/
│   │   └── index.ts
│   └── reports/
│       ├── components/
│       ├── stores/
│       ├── services/
│       ├── types/
│       └── index.ts
└── shared/
    ├── api/
    │   ├── emulate-api.service.ts
    │   ├── runtime-api.service.ts
    │   └── emulate-base-url.ts
    ├── services/
    │   ├── emulate-context.service.ts
    │   └── runtime-ws-bridge.ts
    ├── infrastructure/
    │   └── secure-storage.service.ts
    ├── components/
    ├── constants/
    ├── stores/
    ├── types/
    └── utils/
```

> Cây là target architecture, không phải file list cuối cùng. Không tạo folder rỗng. `logcat.service.ts` và `runtime-ws-bridge.ts` chỉ ở shared nếu có nhiều feature consumer; nếu chỉ phục vụ Network Inspector thì đặt trong feature đó.

### 3.3 Mapping nguồn → đích

| Nguồn | Đích | Ghi chú |
|---|---|---|
| `Emulate.tsx` | `Emulate.tsx` | Giữ entry, giảm orchestration ở Phase 6 |
| `EmulateModule.ts` | `emulate.module.ts` | Theo Code; xác minh importer ngoài |
| `components/EmulatePanel/**` | `app/layout/EmulatePanel/**` | App composition |
| `components/FooterBar.tsx` | `app/layout/FooterBar.tsx` | App layout |
| `components/WorkspacePanel/index.tsx` | `app/layout/WorkspacePanel.tsx` | Chốt sau khi kiểm component ownership |
| `components/TargetListPanel/**` | `features/targets/components/**` | Bao gồm LaunchTargetModal subtree |
| `components/WorkspacePanel/Home/**` | `features/network-inspector/components/Home/**` | Request listing/detail |
| `components/WorkspacePanel/Resources/**` | `features/network-inspector/components/Resources/**` | Resource view |
| `components/WorkspacePanel/Source/**` | `features/network-inspector/components/Source/**` | Source browser |
| `components/WorkspacePanel/Code/**` | `features/network-inspector/components/Code/**` | Code view |
| `components/WorkspacePanel/Log/**` | `features/network-inspector/components/Log/**` | Log view |
| `components/WorkspacePanel/Fuzzer/**` | `features/fuzzer/components/**` | Fuzzer UI |
| `components/WorkspacePanel/Report/**` | `features/reports/components/**` | Report UI |
| `executors/*`, `parsers/*`, `renderers/*`, `handler/*` | `agent/tools/<tool-name>/*` | Mỗi tool có `index.ts`; giữ exports |
| `prompts/**` | `agent/prompts/**` | Giữ nguyên prompt text |
| `hooks/useTargetData.ts` | `features/targets/hooks/` | Target ownership |
| `hooks/useFuzzerPersistence.ts` | `features/fuzzer/hooks/` | Fuzzer persistence |
| `hooks/useNetwork*.ts`, `usePaginatedRequests.ts`, `useRequestFilter.ts` | `features/network-inspector/hooks/` | Network ownership |
| `stores/mobile-connection.store.ts` | `features/targets/stores/` | Device connection |
| `stores/networkStore.ts`, `filterStore.ts`, `websocketStore.ts` | `features/network-inspector/stores/` | Rename kebab-case |
| `stores/reportStore.ts` | `features/reports/stores/report.store.ts` | Store naming |
| `stores/timerStore.ts` | Feature/app theo consumer graph | Không đoán owner |
| `services/emulate-api.service.ts`, `runtime-api.service.ts`, `emulate-base-url.ts` | `shared/api/` | Giữ endpoint/config |
| `services/report-file.service.ts` | `features/reports/services/` | Report persistence |
| `services/secure-storage.service.ts` | `shared/infrastructure/` | Storage boundary |
| `services/runtime-ws-bridge.ts`, `logcat.service.ts` | Network feature hoặc shared | Theo consumer graph |
| `services/emulate-context.service.ts` | `shared/services/` nếu đa consumer | Nếu đơn consumer thì chuyển về owner |
| `types/target.types.ts` | `features/targets/types/` | Giữ domain |
| `types/fuzzer.types.ts` | `features/fuzzer/types/` | Giữ domain |
| `types/network.ts`, `inspector.ts`, `resource.types.ts`, `log.types.ts` | `features/network-inspector/types/` | Chuẩn hóa suffix `.types.ts` |
| `types/filter.types.ts` | Network Inspector hoặc Fuzzer | Theo import graph |
| `utils/fuzzer-resolver.util.ts` | `features/fuzzer/utils/` | Fuzzer |
| `utils/report-resolver.util.ts` | `features/reports/utils/` | Reports |
| `utils/network-event-parser.util.ts`, `request-classifier.util.ts`, `resource-items.util.ts`, `source-files.util.ts`, `source-tree.util.ts` | `features/network-inspector/utils/` | Network |
| `workers/network.worker.ts` | `features/network-inspector/workers/` | Giữ message protocol |

## 4. Kế hoạch theo phase

### Quy ước chung

- Mỗi task tối đa 5 file ghi, tính cả file tạo mới, sửa import và shim. Chia task nếu vượt.
- Mỗi task một commit; rollback bằng `git revert <commit>`.
- Migration dùng shim: move → re-export cũ → sửa importer theo lô ≤5 → grep xác nhận → xóa shim.
- Trước khi tách file lớn, lập bản đồ component/function/state/effect/handler/import. Không format vùng code không liên quan.
- Giữ nguyên UI/className, API path, payload, storage key, worker message, WebSocket event, tool tag và exported function.
- Không thêm dependency hoặc test framework mới.
- Naming theo Code: kebab-case file thường; PascalCase component; `<domain>.module.ts`, `<domain>.store.ts`, `<domain>.service.ts`, `<domain>.types.ts`, `<domain>.constants.ts`, `<domain>.util.ts`.
- Không tạo folder rỗng, không tạo abstraction chỉ để đạt parity hình thức.

### Phase 1 — Baseline và dependency map

- **Mục tiêu:** xác định importer, exports, contracts, side effects và baseline build.
- **Phụ thuộc:** không.

#### Task 1.1 — Xác nhận module entry

- File: `EmulateModule.ts`, `Emulate.tsx`, `index.ts` (nếu chưa có thì tạo).
- Hành động: đối chiếu convention `code.module.ts`; xác minh default/named exports; lập danh sách importer ngoài ZIP.
- Tiêu chí: không đổi public API; chưa xóa shim trước khi grep toàn repo.

#### Task 1.2 — Import/export graph

- File: báo cáo `emulate-import-graph.md`, không sửa source.
- Hành động: ghi mọi import, dynamic import, alias, barrel, cross-feature dependency và orphan candidate.
- Tiêu chí: mỗi source file có owner/đích; file chưa rõ owner chuyển vào Q-list.

#### Task 1.3 — Baseline kiểm tra

- File: không sửa source.
- Hành động: chạy typecheck/build/lint/test scripts có thật trong repository đầy đủ; ghi lỗi baseline.
- Tiêu chí: có baseline để so sánh. Không suy đoán lệnh do ZIP không có package/tsconfig.

#### Task 1.4 — Agent tool contract inventory

- File: `constants/tools.ts`, `constants/tag-registry.ts`, `dto/emulate.dto.ts`, module entry.
- Hành động: lập bảng tool tag → parser → executor → renderer → handler; ghi input/output schema.
- Tiêu chí: mọi tool có registration và public export xác định.

### Phase 2 — App shell và feature migration (chỉ di chuyển)

- **Mục tiêu:** đổi structure, chưa refactor business logic.
- **Phụ thuộc:** Phase 1.

#### Task 2.1 — Tạo module skeleton

- File: `EmulateModule.ts`, `emulate.module.ts`, `index.ts`, tối đa 2 importer.
- Hành động: tạo root structure theo Code, đổi module filename; giữ shim nếu importer cũ chưa migrate.
- Tiêu chí: module loader resolve được.

#### Task 2.2 — App shell

- File: `components/EmulatePanel/index.tsx`, `components/FooterBar.tsx`, `components/WorkspacePanel/index.tsx` và importer.
- Đích: `app/layout/`.
- Tiêu chí: giữ JSX, props, event flow; app không sở hữu business logic của feature.

#### Task 2.3 — Targets migration

- File: `components/TargetListPanel/**` theo lô ≤5.
- Đích: `features/targets/components/`.
- Tiêu chí: list/create/edit/delete/launch flow không đổi.

#### Task 2.4 — Network Home migration

- File: `components/WorkspacePanel/Home/**` theo lô ≤5.
- Đích: `features/network-inspector/components/Home/`.
- Tiêu chí: request list, selection, filter, detail không đổi.

#### Task 2.5 — Network Resources/Source/Code/Log migration

- File: `Resources/**`, `Source/**`, `Code/**`, `Log/**` theo lô ≤5.
- Đích: `features/network-inspector/components/`.
- Tiêu chí: panel navigation và rendering không đổi.

#### Task 2.6 — Fuzzer migration

- File: `components/WorkspacePanel/Fuzzer/**` theo lô ≤5.
- Đích: `features/fuzzer/components/`, asset `fuzzer.html` vào `assets/`.
- Tiêu chí: tab, payload, progress/results, history hoạt động như cũ.

#### Task 2.7 — Reports migration

- File: `components/WorkspacePanel/Report/**`.
- Đích: `features/reports/components/`.
- Tiêu chí: create/list/read/update/view không đổi.

### Phase 3 — Agent tools và prompts theo Code

- **Mục tiêu:** mỗi tool là một package nhỏ có ownership và public index.
- **Phụ thuộc:** Phase 1; có thể song song Phase 2 sau khi contract được khóa.

#### Task 3.1 — Tool mapping

- File: toàn bộ `executors/*`, `parsers/*`, `renderers/*`, `handler/*`, `constants/tools.ts`, `constants/tag-registry.ts`.
- Hành động: map 18 executor/parser/renderer groups thành `agent/tools/<tool-name>/`; xác định handler optional.
- Tiêu chí: không tool tag nào bị mất hoặc đổi.

#### Task 3.2 — Fuzzer tools

- File theo từng tool, tối đa 5 file/task: `DeleteFuzzer*`, `ListFuzzers*`, `GetFuzzerDetail*`, `SendToFuzzer*`, `RunFuzzer*`, `UpdateFuzzerContent*`.
- Đích: `agent/tools/delete-fuzzer/`, `list-fuzzers/`, `get-fuzzer-detail/`, `send-to-fuzzer/`, `run-fuzzer/`, `update-fuzzer-content/`.
- Tiêu chí: parser/executor/renderer pairing đúng; exports giữ nguyên.

#### Task 3.3 — Network/resource tools

- File: `ApplyFilter*`, `GetHttpsDetail*`, `GetResourceContent*`, `GetSourceDetail*`, `ListHosts*`, `ListHttps*`, `ListResources*`, `ListSources*`.
- Đích: mỗi tool một folder `agent/tools/<tool-name>/`.
- Tiêu chí: schema và output renderer không đổi.

#### Task 3.4 — Report tools

- File: `CreateReport*`, `ListReports*`, `ReadReport*`, `UpdateReport*`.
- Đích: `agent/tools/create-report/`, `list-reports/`, `read-report/`, `update-report/`.
- Tiêu chí: report paths, tags, payloads không đổi.

#### Task 3.5 — Prompts

- File: `prompts/executor/**`, `prompts/filter-agent/**`, `prompts/orchestrator/**`, `prompts/AGENT_NAMING.md`.
- Đích: `agent/prompts/**`.
- Hành động: giữ nguyên prompt text và compose order.
- Tiêu chí: prompt output tương đương baseline.

#### Task 3.6 — Registry và barrel exports

- File: `agent/tag-registry.ts`, từng `agent/tools/*/index.ts`, `emulate.module.ts`.
- Tiêu chí: registry import qua tool index; không circular dependency; exports module giữ nguyên.

### Phase 4 — Stores, hooks, types, constants, utils

- **Mục tiêu:** chuyển ownership và chuẩn hóa naming; không đổi state shape/persistence.
- **Phụ thuộc:** Phase 2.

#### Task 4.1 — Target state/hooks/types

- File: `mobile-connection.store.ts`, `useTargetData.ts`, `target.types.ts`, `apps.ts`.
- Đích: `features/targets/{stores,hooks,types}/`.
- Tiêu chí: store name, state keys, actions và selectors giữ nguyên.

#### Task 4.2 — Network stores

- File: `networkStore.ts`, `filterStore.ts`, `websocketStore.ts`.
- Đích: `features/network-inspector/stores/{network,filter,websocket}.store.ts`.
- Tiêu chí: chỉ đổi path/naming; state transitions không đổi.

#### Task 4.3 — Fuzzer/report/timer state

- File: `reportStore.ts`, `timerStore.ts`, `useFuzzerPersistence.ts`.
- Đích: report store → reports; persistence hook → fuzzer; timer theo consumer graph.
- Tiêu chí: storage key, serialization, hydration, timer semantics không đổi.

#### Task 4.4 — Network hooks và worker

- File: `useNetworkEvents.ts`, `useNetworkWorker.ts`, `usePaginatedRequests.ts`, `useRequestFilter.ts`, `network.worker.ts`.
- Đích: `features/network-inspector/{hooks,workers}/`.
- Tiêu chí: event ordering, worker protocol, pagination/filter boundaries không đổi.

#### Task 4.5 — Domain types

- File: `fuzzer.types.ts`, `filter.types.ts`, `network.ts`, `inspector.ts`, `log.types.ts`, `resource.types.ts`, `target.types.ts`, `apps.ts`.
- Hành động: chuyển theo domain; chuẩn hóa `network.types.ts`, `inspector.types.ts`, `apps.types.ts` nếu importer graph cho phép.
- Tiêu chí: không duplicate type; giữ re-export compatibility trong migration.

#### Task 4.6 — Constants

- File: `launch-platforms.ts`, `methods.ts`, `platforms.ts`, `resource.ts`, `status.ts`, `defaults.ts`, `tools.ts`, `tag-registry.ts`.
- Hành động: target constants → targets; resource constants → Network Inspector; registry → agent; các file còn lại theo consumer graph.
- Tiêu chí: values không đổi; shared chỉ chứa constants đa feature.

#### Task 4.7 — Utilities

- File: `fuzzer-resolver.util.ts`, `report-resolver.util.ts`, `network-event-parser.util.ts`, `request-classifier.util.ts`, `resource-items.util.ts`, `source-files.util.ts`, `source-tree.util.ts`, `prettify.ts`, `tool-result.util.ts`, `wasm-detector.util.ts`, `logger.util.ts`, `utils/index.ts`.
- Hành động: chuyển theo owner; loại barrel không cần thiết sau khi xác minh importer.
- Tiêu chí: pure util không tự truy cập window/storage/network.

### Phase 5 — Services và infrastructure boundary

- **Mục tiêu:** tách HTTP/runtime/storage khỏi component và executor.
- **Phụ thuộc:** Phase 2–4.

#### Task 5.1 — API clients

- File: `emulate-api.service.ts`, `runtime-api.service.ts`, `emulate-base-url.ts`.
- Đích: `shared/api/`.
- Hành động: phân định Emulate API và runtime API; base URL/config một nguồn sự thật.
- Tiêu chí: URL, headers, timeout, response mapping giữ nguyên.

#### Task 5.2 — RunFuzzer I/O boundary

- File: `RunFuzzerExecutor.ts`, `runtime-api.service.ts`, secure-storage hoặc Fuzzer service.
- Hành động: chuyển fetch/localStorage sang service; executor chỉ điều phối use case.
- Tiêu chí: request payload, endpoint, auth, retry/timeout và result shape tương đương.

#### Task 5.3 — WebSocket và worker lifecycle

- File: `runtime-ws-bridge.ts`, `useNetworkEvents.ts`, `useNetworkWorker.ts`.
- Hành động: bridge sở hữu connect/disconnect; hook subscribe/unsubscribe; worker xử lý message đã typed.
- Tiêu chí: không duplicate socket/listener; cleanup khi unmount/terminate.

#### Task 5.4 — Secure storage

- File: `secure-storage.service.ts` và các consumer.
- Hành động: phân biệt secure secret storage với browser preference storage; tập trung key access.
- Tiêu chí: giữ key names và serialized schema; không làm mất dữ liệu cũ.

#### Task 5.5 — Report persistence

- File: `report-file.service.ts`, `report-resolver.util.ts`, `reportStore.ts`.
- Đích: `features/reports/services/` và reports store/utils.
- Tiêu chí: report path, naming, encoding và lifecycle không đổi.

#### Task 5.6 — Context/logging/logcat

- File: `emulate-context.service.ts`, `logcat.service.ts`, `logger.util.ts`.
- Hành động: shared chỉ khi nhiều consumer; logcat thuộc Network Inspector nếu single-owner; chuẩn hóa log levels.
- Tiêu chí: không mất diagnostic/error logs.

### Phase 6 — Clean Code sâu và type safety

- **Mục tiêu:** giảm complexity sau khi ownership ổn định; không gộp với task move files.
- **Phụ thuộc:** Phase 2–5.

#### Task 6.1 — Tách `useNetworkEvents.ts` (929 dòng)

- Bước 0: map event types, listeners, parsing, filtering, state updates và cleanup.
- Đích dự kiến: hook orchestration, subscription service, parser util, network event types.
- Tiêu chí: event order/dedup/filter/reconnect/cleanup giữ nguyên; message boundary không còn `any` không cần thiết.

#### Task 6.2 — Tách `RequestTable.tsx` (1391 dòng)

- Bước 0: map columns, row rendering, selection, sorting, pagination/virtualization, keyboard/context menu.
- Đích dự kiến: `RequestTable/RequestTable.tsx`, `RequestRow.tsx`, `RequestTableHeader.tsx`, `request-columns.tsx`, hooks theo trách nhiệm.
- Tiêu chí: DOM semantics, sort, selection, scroll, keyboard behavior không đổi.

#### Task 6.3 — Tách `TargetModal.tsx` (1243 dòng)

- Bước 0: map form fields, validation, platform sections, runtime operations, modal state.
- Đích dự kiến: TargetModal composition, form, platform panels, `useTargetForm`.
- Tiêu chí: create/update payload, validation, error display, close behavior không đổi.

#### Task 6.4 — Tách Fuzzer `RequestPanel/index.tsx` (1065 dòng)

- Bước 0: map request model, tabs, body/header/param state, payload generation, send, history, modal lifecycle.
- Đích dự kiến: RequestPanel composition, request editor hook, tab components, payload helpers.
- Tiêu chí: request serialization, preview/send output tương đương.

#### Task 6.5 — Tách `Emulate.tsx` (911 dòng)

- Bước 0: map effects, state, handlers, panel switching, target/network/fuzzer/report orchestration.
- Đích dự kiến: root composition; hooks/store theo state owner. Không tạo hook tổng hợp ôm toàn bộ logic.
- Tiêu chí: startup, panel state, target selection, network stream, cleanup và persisted preferences không đổi.

#### Task 6.6 — Tách `FilterPanel.tsx` và `Home.tsx`

- File: `FilterPanel.tsx` 779 dòng, `Home.tsx` 668 dòng, `requestColumns.ts`.
- Hành động: tách filter query/state và Home composition; preference persistence qua service.
- Tiêu chí: filter semantics, saved preferences, query và visible columns giữ nguyên.

#### Task 6.7 — Tách Fuzzer tab/modals

- File: `PayloadValueModal.tsx` 758, `ParamTab.tsx` 728, `HeaderTab.tsx` 727, `PayloadPreviewModal.tsx` 497 và các tab/modal còn lại.
- Hành động: mỗi task ≤5 file; tách form sections và pure payload helpers.
- Tiêu chí: tab switching, edit state, payload generation, progress/results không đổi.

#### Task 6.8 — Type safety

- Ưu tiên `useNetworkEvents.ts`, `network.worker.ts`, TargetModal, Fuzzer RequestPanel và tool boundaries.
- Hành động: discriminated unions cho worker/network messages; typed DTO cho target/fuzzer/report; validate unknown input tại boundary.
- Tiêu chí: không thay `any` bằng `unknown` rồi cast ngay.

#### Task 6.9 — Logging/error handling

- Phân loại 122 console calls; giữ error/warn có giá trị; thay debug noise bằng logger có level.
- Tiêu chí: không nuốt exception; production không spam debug; lỗi vẫn quan sát được.

### Phase 7 — Final audit và regression

- **Mục tiêu:** xác nhận import graph, runtime lifecycle, contracts và behavior.
- **Phụ thuộc:** Phase 1–6.

#### Task 7.1 — Import/circular audit

- Kiểm tra relative imports, barrel cycles, deep feature imports, orphan files, duplicate exports.
- Tiêu chí: không circular dependency mới; feature chỉ import feature khác qua public `index.ts`.

#### Task 7.2 — Runtime lifecycle audit

- Kiểm tra WebSocket, worker, event listeners, timers, AbortController, subscriptions, object URLs.
- Tiêu chí: mọi resource có owner và cleanup; không listener/worker tồn tại sau dispose/unmount.

#### Task 7.3 — Contract audit

- Kiểm tra tool tags, parser schema, executor output, renderer props, runtime API, storage keys, worker messages, WebSocket events.
- Tiêu chí: không contract drift ngoài task migration được duyệt.

#### Task 7.4 — Naming/structure audit

- Kiểm tra `emulate.module.ts`, kebab-case, PascalCase components, suffix `.store.ts`, `.service.ts`, `.types.ts`, `.constants.ts`, `.util.ts`.
- Tiêu chí: không folder rỗng; không folder một file thiếu lý do; không còn technical-layer folders ở root.

#### Task 7.5 — Build/typecheck/lint

- Chạy scripts thực tế từ repository đầy đủ, so baseline Phase 1.
- Tiêu chí: không lỗi mới; không báo build pass nếu chỉ kiểm syntax/import.

#### Task 7.6 — Manual smoke test

- Targets: list/create/edit/delete/launch, mobile connection, profile/platform selection.
- Network Inspector: event stream, request table, filters, detail tabs, WebSocket, Resources, Source, Code, Log.
- Fuzzer: add/send request, edit headers/params/body, preview, run, progress/results, history/persistence.
- Reports: create/list/read/update/view và file persistence.
- Lifecycle: mount/unmount/reopen, reconnect runtime, terminate worker, reload app.

## 5. Rủi ro và ảnh hưởng ngoài phạm vi

1. **Importer ngoài module:** ZIP không chứa app cha. Không xóa `EmulateModule.ts` trước khi grep toàn repository.
2. **Module registry:** giữ nguyên export contract theo module loader; đối chiếu với `code.module.ts`.
3. **Runtime API:** không đổi base URL, port, headers, timeout, auth, retry hoặc response envelope trong restructure phase.
4. **Worker:** giữ nguyên message protocol và event names.
5. **WebSocket:** tránh tạo nhiều socket sau khi tách hook/bridge.
6. **Persistence:** giữ localStorage/secure storage keys và serialized state để không mất filter/history/preferences.
7. **Agent Tools:** Code dùng `agent/tools/<name>/` với parser/executor/renderer/handler và `index.ts`; Emulate giữ exports mà registry/host hiện tại tiêu thụ.
8. **Build config:** ZIP không chứa package scripts, tsconfig, eslint config và alias config; lệnh build phải lấy từ repo đầy đủ.

## 6. Checklist Clean Code cho Executor

- Giữ nguyên behavior, UI, API, storage và event contracts.
- Không format vùng code không liên quan; không trộn move, architecture và business logic trong một task.
- Mỗi task ≤5 file ghi, commit riêng, có tiêu chí pass.
- File thường kebab-case; React component PascalCase; naming suffix nhất quán.
- Một file một component chính; chỉ tách component có trách nhiệm độc lập.
- Hàm cùng một mức trừu tượng; tránh boolean flags khó hiểu.
- Không `any` không cần thiết; không cast mù; validate dữ liệu runtime/worker/network.
- Không import sâu qua feature boundary; dùng `index.ts`.
- Component/executor không tự gọi HTTP/storage khi đã có service boundary.
- Không mutate state ngoài store contract; tránh mutable singleton có lifecycle không rõ.
- Mọi effect/subscription/timer/socket/worker phải cleanup.
- Không `console.log` debug; giữ error/warn có giá trị.
- Không catch rồi bỏ qua lỗi; fallback phải có behavior xác định.
- Không thêm dependency hoặc abstraction/folder không có nhu cầu.
- Không đổi tool tags, parser schema, executor result, renderer props, worker messages, WebSocket event names hoặc storage keys nếu chưa có task contract riêng.
- Khi move/rename: grep importer, shim → migrate → xóa shim.
- Cập nhật tài liệu module/AGENTS nếu repo có.

## 7. Điểm cần xác minh trước khi Executor bắt đầu

| ID | Cần xác minh | Lý do |
|---|---|---|
| Q01 | Importer ngoài của `EmulateModule.ts` | Module loader có thể import path cũ |
| Q02 | Public exports hiện tại của Emulate và Code | Chốt `index.ts`/`emulate.module.ts` |
| Q03 | Consumer graph `timerStore`, `useHealthCheck`, `emulate-context.service` | Xác định owner |
| Q04 | Consumer của `runtime-ws-bridge` và `logcat.service` | Chọn shared hay Network Inspector |
| Q05 | Worker message types và event ordering | Tránh đổi network behavior |
| Q06 | localStorage/secure storage keys/schema | Tránh mất persisted data |
| Q07 | RunFuzzer fetch endpoint/auth | Tách service giữ nguyên contract |
| Q08 | Agent tool registry ở app cha | Đảm bảo discovery/rendering |
| Q09 | Typecheck/build/lint scripts | Không suy đoán lệnh |
| Q10 | Console calls cần giữ | Không xóa diagnostics hữu ích |

## 8. Tiêu chí hoàn thành

- [ ] Mọi source file có mapping cũ → mới; không mất file/export.
- [ ] Root tương thích Code: `app/`, `agent/`, `features/`, `shared/`; entry `emulate.module.ts`.
- [ ] Feature ownership rõ; không import chéo feature qua internal path.
- [ ] Mỗi Agent Tool nằm trong folder riêng có `index.ts`.
- [ ] Không folder rỗng hoặc folder hình thức.
- [ ] Không circular dependency mới.
- [ ] Worker/WebSocket/effect cleanup được xác minh.
- [ ] API/tool/storage/worker/event contracts không đổi ngoài task riêng được duyệt.
- [ ] Build/typecheck/lint không có lỗi mới so baseline.
- [ ] Manual smoke test đủ 4 feature và module lifecycle.
- [ ] Báo cáo cuối ghi file move/split/merge/delete, test đã chạy và debt còn lại.

## Phụ lục A — Top files cần lập bản đồ trước khi tách

| Dòng | File |
|---:|---|
| 1391 | `components/WorkspacePanel/Home/RequestTable.tsx` |
| 1243 | `components/TargetListPanel/TargetModal.tsx` |
| 1065 | `components/WorkspacePanel/Fuzzer/WorkspacePanel/RequestPanel/index.tsx` |
| 929 | `hooks/useNetworkEvents.ts` |
| 911 | `Emulate.tsx` |
| 847 | `prompts/filter-agent/examples.ts` |
| 779 | `components/WorkspacePanel/Home/FilterPanel.tsx` |
| 758 | `components/WorkspacePanel/Fuzzer/WorkspacePanel/RequestPanel/modal/PayloadValueModal.tsx` |
| 728 | `components/WorkspacePanel/Fuzzer/WorkspacePanel/RequestPanel/TabContent/ParamTab.tsx` |
| 727 | `components/WorkspacePanel/Fuzzer/WorkspacePanel/RequestPanel/TabContent/HeaderTab.tsx` |
| 706 | `services/emulate-api.service.ts` |
| 671 | `components/TargetListPanel/index.tsx` |
| 668 | `components/WorkspacePanel/Home/Home.tsx` |
| 589 | `components/TargetListPanel/RunningOptionTargetModal.tsx` |
| 545 | `components/WorkspacePanel/Home/RequestDetail/Body.tsx` |
| 497 | `components/WorkspacePanel/Fuzzer/WorkspacePanel/RequestPanel/modal/PayloadPreviewModal.tsx` |
| 465 | `components/WorkspacePanel/Code/index.tsx` |
| 436 | `prompts/filter-agent/tools-reference.ts` |
| 436 | `components/WorkspacePanel/index.tsx` |
| 417 | `components/TargetListPanel/LaunchTargetModal/LaunchTargetModal.tsx` |
| 409 | `components/TargetListPanel/LaunchTargetModal/MethodPanel.tsx` |
| 398 | `renderers/RunFuzzerRenderer.tsx` |
| 390 | `components/WorkspacePanel/Resources/ResourcePreview.tsx` |
| 384 | `workers/network.worker.ts` |
| 377 | `hooks/useFuzzerPersistence.ts` |

## Phụ lục B — Trình tự thực hiện

1. Phase 1 hoàn thành trước khi di chuyển hàng loạt.
2. Phase 2 và Phase 3 có thể song song khi public contracts đã khóa.
3. Phase 4 chỉ chuyển ownership/naming; chưa đổi state architecture.
4. Phase 5 chuyển I/O boundary nhưng giữ wire/storage contracts.
5. Phase 6 refactor logic trong file lớn.
6. Phase 7 là cổng bắt buộc trước merge.
