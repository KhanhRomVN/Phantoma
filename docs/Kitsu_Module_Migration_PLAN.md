# Kitsu Module — JavaScript to TypeScript/TSX Migration PLAN

> **Mục tiêu:** chuyển toàn bộ source `Kitsu_js_src` thành một module React/TypeScript độc lập tại `src/renderer/src/modules/Kitsu/`, sử dụng `Code.zip` làm mẫu tham chiếu về module entry và cách tích hợp trong Electron renderer. Kết quả phải bảo toàn nguyên trạng logic, UI, UX, interaction, dữ liệu mẫu và hành vi mock hiện tại của Kitsu.
>
> **Nguyên tắc chuyển đổi:** đây là migration ngôn ngữ và đóng gói module, không phải redesign hoặc business refactor. Chỉ thay đổi những gì bắt buộc để source JavaScript chạy dưới TypeScript/TSX và được mount như một module Electron. Không bổ sung backend, API thật, persistence thật hoặc tính năng mới.
>
> **Phạm vi chính:** `src/renderer/src/modules/Kitsu/`. Chỉ chỉnh điểm đăng ký/mount bên ngoài module khi Phase 0 xác minh ứng dụng Electron thực sự yêu cầu. Không thay đổi `modules/Code`, Electron main/preload hoặc các module khác.

---

## 0. Quy ước nguồn và phạm vi

### 0.1 Source aliases

| Alias | Đường dẫn | Vai trò |
|---|---|---|
| Kitsu source | `temp/Kitsu/src/` — được cung cấp qua `Kitsu_js_src.zip` | Source gốc cần chuyển đổi. Giữ nguyên feature, mock data, UI, UX, flow và hành vi. |
| Code module reference | `src/renderer/src/modules/Code/` — được cung cấp qua `Code.zip` | Mẫu tham chiếu về module root, `Code.tsx`, `index.ts`, cách tổ chức `app/`, `features/`, `shared/` và cách dùng import nội bộ. Không sao chép các capability riêng của Code. |
| Kitsu target | `src/renderer/src/modules/Kitsu/` | Module đích chứa toàn bộ Kitsu UI, feature, mock data, shared components, assets và styles. |
| Electron renderer host | `src/renderer/src/` | Nơi mount hoặc đăng ký module Kitsu theo cơ chế hiện có của ứng dụng. Chỉ sửa integration point đã xác minh. |

### 0.2 Quy ước sử dụng `Code.zip`

`Code.zip` có module root gồm `Code.tsx`, `index.ts`, `code.module.ts` cùng các nhóm `agent/`, `app/`, `features/` và `shared/`.

Kitsu sẽ kế thừa những điểm phù hợp:

- Có component entry ở module root: `Kitsu.tsx`.
- Có public barrel ở module root: `index.ts`.
- Các feature và shared code được giữ trong module riêng, không đặt lẫn vào `renderer/src/components` hoặc `renderer/src/utils`.
- Import nội bộ được tổ chức theo boundary của module; không phụ thuộc vào đường dẫn của project nguồn `temp/Kitsu`.

Không sao chép máy móc `agent/`, `code.module.ts`, Code stores, Code IPC services hoặc Code tool registries. Source Kitsu hiện không có agent prompts, Zen tools, MCP tools hay module-specific executors tương ứng. Chỉ tạo file đăng ký riêng nếu Phase 0 xác minh module loader của ứng dụng có contract bắt buộc cho mọi module; không tạo chỉ để giống Code.

### 0.3 Phạm vi bảo toàn

- Giữ nguyên tất cả 12 feature hiện có và các luồng Library → Project → Chapter → Pipeline.
- Giữ nguyên component hierarchy, JSX structure, `className`, inline styles, CSS, responsive behavior, keyboard shortcuts, drag/drop, clipboard, modal, popover, toast và animation.
- Giữ nguyên state transitions, callbacks, timer, random values, giả lập job progress và thứ tự thao tác.
- Giữ nguyên mock data và virtual filesystem; không thay bằng data/API thật.
- Không thay đổi nội dung, wording, label, icon, màu sắc, kích thước hoặc bố cục.
- Không thực hiện business refactor, không chia nhỏ component chỉ vì file dài, không đổi tên feature hoặc component nếu không bắt buộc cho tích hợp.

### 0.4 Quy tắc về mock và persistence

Kitsu source tự mô tả là `FAKE UI + MOCK DATA`. `App.jsx` không dùng `localStorage`; mọi thao tác persistence đang đi qua `fsAdapter` mô phỏng virtual disk.

Vì vậy:

- `fsAdapter` tiếp tục là mock adapter; không chuyển sang `codeApi`, Node `fs`, Electron IPC hoặc backend.
- `writeJSON` tiếp tục chỉ ghi log mô phỏng; `readJSON` tiếp tục trả `null`; `renameFolder` tiếp tục giữ hành vi `EBUSY` khi `locked` và trả về đường dẫn đích trong trường hợp còn lại.
- Các dữ liệu khởi tạo như `seedProjects`, `seedChars`, `mkChapters`, `genPages`, `MOCK_DISK`, `MOCK_PARENTS`, `MOCK_RAW_FOLDERS` được giữ nguyên nội dung và cách sử dụng.
- Những hành vi giả lập dựa trên `setTimeout`, `setInterval`, `Math.random`, `URL.createObjectURL` hoặc state cục bộ phải được giữ nguyên.
- Không tạo local database, Zustand store, API service hoặc persistence layer mới.

### 0.5 Những nội dung không thuộc phạm vi

- Không thêm xử lý OCR, normalize, clean, translate, typeset hoặc export thật.
- Không thêm tích hợp LLM, API key thật, file watcher hoặc filesystem thật.
- Không biến các thao tác giả lập thành thao tác hệ thống.
- Không thay đổi hành vi chọn ảnh, paste URL, drag/drop hoặc cách hiển thị trạng thái lưu.
- Không chỉnh sửa Code module để Kitsu có thể tái sử dụng logic riêng của Code.
- Không yêu cầu tạo test suite hoặc viết test sau từng phase. PLAN tập trung vào migration source và tích hợp module.

---

## 1. Source audit — hiện trạng thực tế

### 1.1 Kitsu source inventory

Kiểm kê từ `Kitsu_js_src.zip`:

| Khu vực | Files | LOC | Trọng tâm |
|---|---:|---:|---|
| `app/` | 6 | 168 | App shell, root application và standalone React mount. |
| `assets/` | 1 | 1 | Logo payload. File có nội dung một dòng rất dài nên LOC không phản ánh dung lượng thực. |
| `features/chapter-workspace/` | 3 | 58 | Workspace màn hình xử lý chapter và cấu hình workspace. |
| `features/chapters/` | 7 | 100 | Chapter, volume, stage pips, mock chapter và chapter progress. |
| `features/characters/` | 4 | 78 | Characters tab, mock characters và character utilities. |
| `features/glossary/` | 2 | 20 | Glossary tab. |
| `features/jobs/` | 2 | 19 | Jobs popover. |
| `features/library/` | 3 | 62 | Library screen và cấu hình Library. |
| `features/pages/` | 10 | 155 | Page canvas, page art, bubble boxes, page mock và typesetting utilities. |
| `features/pipeline/` | 18 | 563 | Pipeline stages, stage components, stage actions, options và progress. |
| `features/projects/` | 13 | 338 | Project screens/tabs/dialogs, mock project data, constants và progress. |
| `features/prompts/` | 5 | 88 | Prompt modal, prompts tab, default prompts và renderer. |
| `features/settings/` | 2 | 25 | Settings dialog. |
| `features/sources/` | 3 | 58 | Sources tab và inbox utility. |
| `shared/components/` | 13 | 96 | Buttons, dialogs, icons, inputs và media components. |
| `shared/constants/` | 1 | 12 | Language constants. |
| `shared/infrastructure/` | 2 | 19 | Mock filesystem adapter và mock filesystem data. |
| `shared/utils/` | 4 | 10 | Format, IDs, math và paths. |
| `styles/` | 1 | 134 | Toàn bộ app CSS dưới dạng string. |
| **Tổng** | **100** | **2.004** | Chưa phản ánh đúng dung lượng các file một dòng như logo và một số data payload. |

Extension source:

| Loại | Số lượng | Xử lý |
|---|---:|---|
| `.jsx` | 56 | 55 file chuyển thành `.tsx`; riêng `app/main.jsx` không chuyển vào module vì chỉ làm standalone React mount. |
| `.js` | 44 | Chuyển thành `.ts`, giữ nguyên nội dung và export semantics. |
| **Tổng source** | **100** | 99 file được chuyển/đổi vị trí; `app/main.jsx` bị loại khỏi module và bổ sung `index.ts` ở module root. |

Sau migration dự kiến có **55 file `.tsx` và 45 file `.ts`**, tổng cộng 100 file trong target module. Trong đó `app/App.jsx` được chuyển thành `Kitsu.tsx`, còn `index.ts` là barrel mới ở module root.

### 1.2 Feature inventory

| Feature | Files | Năng lực hiện có cần bảo toàn |
|---|---:|---|
| `chapter-workspace` | 3 | Workspace layout, page filmstrip, stage navigation, resize interaction và stage progress. |
| `chapters` | 7 | Add chapter/volume, chapter list, stage pips, chapter mock data và progress calculation. |
| `characters` | 4 | Character list/editor, mock character data và character utility. |
| `glossary` | 2 | Glossary tab và nội dung glossary hiện có. |
| `jobs` | 2 | Jobs popover, running/completed/cancelled states và progress display. |
| `library` | 3 | Library screen, library view constants và project entry flow. |
| `pages` | 10 | Page model, page art, bubble boxes, canvas, reading order, text fitting và typesetting. |
| `pipeline` | 18 | OCR, clean, normalize, translate, typeset, export, stage actions và progress. |
| `projects` | 13 | Project creation, details, covers, files, description, mock data và project progress. |
| `prompts` | 5 | Default prompts, prompt modal, prompt list và prompt rendering. |
| `settings` | 2 | Settings dialog và toàn bộ setting state hiện tại. |
| `sources` | 3 | Watched sources, inbox view và raw inbox helper. |

### 1.3 Root application hiện tại

`app/App.jsx` đang là root component thực tế của Kitsu. Nó sở hữu:

- `db`, `route`, `pages`, `jobs`, `toasts`, `modal`, `pop`, `last` và `settings` state.
- Các thao tác cập nhật project/chapter/stage/page.
- Job simulation, timer progress, cancel job, completion callback và stale-stage behavior.
- Source scanning simulation, toast, folder rename simulation và mock filesystem commits.
- App shell, breadcrumb, project/chapter switch, Library/Project/Workspace view, Jobs popover và dialogs.

Đây là component cần chuyển trực tiếp thành `Kitsu.tsx`. Không viết lại state management hoặc chuyển state sang store mới.

`app/main.jsx` chỉ gọi `createRoot(document.getElementById("root"))` để chạy Kitsu như một web app độc lập. Khi trở thành module Electron, Kitsu phải được mount bởi renderer host; không được gọi `createRoot` lần thứ hai bên trong module.

### 1.4 Shared infrastructure và dependency hiện tại

- External imports trong source chỉ gồm `react` và `react-dom/client`; `react-dom/client` chỉ được dùng tại `app/main.jsx`.
- Source sử dụng alias `@/` để trỏ tới root của Kitsu source và relative imports cho một số shell/component.
- Không có `fetch`, `axios`, Electron API, IPC hoặc backend client trong source được kiểm kê.
- `styles/app.styles.js` export CSS string và được inject trực tiếp bằng `<style>{css}</style>` trong root component.
- `assets/logo.js` chứa logo payload dạng một dòng; phải bảo toàn nguyên nội dung.
- `ImageDrop` sử dụng `URL.createObjectURL` cho local file và chỉ mô phỏng nhận URL; không có cơ chế tải ảnh qua API trong source.

### 1.5 Module reference từ Code.zip

Code module cung cấp mẫu tối thiểu phù hợp cho Kitsu:

| Code reference | Áp dụng cho Kitsu |
|---|---|
| `Code.tsx` | Tạo `Kitsu.tsx` làm module root component. |
| `index.ts` | Tạo public barrel export component Kitsu. |
| `app/` | Giữ app shell riêng trong module Kitsu. |
| `features/` | Giữ nguyên 12 feature của Kitsu theo source. |
| `shared/` | Giữ UI primitives, constants, mock filesystem và utilities dùng chung. |
| `code.module.ts` | Không port sang Kitsu trừ khi host module loader có contract đăng ký tương ứng đã được xác minh. |
| `agent/` | Không tạo; Kitsu source không có agent subsystem. |

### 1.6 Giới hạn audit

- ZIP không chứa Electron renderer root, module loader, routing/launcher, `tsconfig`, package scripts hoặc main/preload contracts. Phase 0 phải xác minh các contract này trong working tree thật trước khi quyết định integration point.
- Không được tự suy đoán tên registry, route, IPC channel hoặc module metadata. Nếu module được mount trực tiếp qua component import thì chỉ cần `index.ts` và integration đúng điểm hiện có.
- Không được thêm dependency mới nếu các package React hiện tại đã đáp ứng source.

---

## 2. Mục tiêu kiến trúc và ownership

### 2.1 Kitsu module ownership

`modules/Kitsu` sở hữu toàn bộ UI và logic cục bộ của ứng dụng Kitsu:

| Khu vực | Ownership |
|---|---|
| `Kitsu.tsx` | Root React component, app state hiện tại, routing nội bộ và composition màn hình. |
| `app/shell/` | Shell navigation components như breadcrumb, chapter switch, project switch và bell menu. |
| `features/*` | Các màn hình, dialogs, tab, pipeline stages, mock data, constants và utilities thuộc từng feature. |
| `shared/components/` | UI primitives được nhiều feature sử dụng. |
| `shared/infrastructure/filesystem/` | Mock virtual filesystem adapter và dữ liệu mock filesystem. |
| `shared/constants/`, `shared/utils/` | Constants và pure helpers đang dùng chung. |
| `assets/`, `styles/` | Logo payload và CSS nguyên bản của Kitsu. |

### 2.2 Không đưa Kitsu vào ownership của Code

- Không import Code stores, Code services, Code APIs, Code IPC hoặc Code UI components.
- Không dùng Code project/workspace state để thay cho `Kitsu` state.
- Không dùng Code filesystem hoặc `codeApi.fs` cho `fsAdapter`.
- Không dùng Code tool registry hoặc `code.module.ts` để đăng ký các mock pipeline actions.
- Không sửa Code module để Kitsu có thể chạy.

### 2.3 Dependency direction

```text
Electron Renderer Host
        │
        ▼
modules/Kitsu/index.ts
        │
        ▼
modules/Kitsu/Kitsu.tsx
        │
        ├── app/shell/
        ├── features/*
        │      ├── components/
        │      ├── constants/
        │      ├── infrastructure/mock/
        │      └── utils/
        │
        ├── shared/components/
        ├── shared/infrastructure/filesystem/
        ├── shared/constants/
        ├── shared/utils/
        ├── assets/
        └── styles/
```

Quy tắc:

- Feature được import qua barrel `features/<feature>/index.ts` khi source đã có barrel tương ứng.
- Component trong cùng feature có thể import file lân cận trực tiếp.
- `shared/` không import từ `features/`.
- Không thêm cross-module dependency sang Code.
- Không thêm service/store/adapter mới nếu hành vi hiện tại đã được xử lý bằng React state và `fsAdapter`.

### 2.4 Mức độ restructure được phép

Chỉ thực hiện các thay đổi cấu trúc cần thiết để module hoạt động:

1. Đưa root application từ `app/App.jsx` lên `Kitsu.tsx`.
2. Loại bỏ standalone mount `app/main.jsx`.
3. Giữ app shell components trong `app/shell/`.
4. Giữ nguyên các feature folders và shared folders hiện tại.
5. Đổi extension `.jsx`/`.js` sang `.tsx`/`.ts`.
6. Rebase import aliases và tạo type contracts tối thiểu để TypeScript hiểu đúng source.

Không đổi tên hàng loạt file, không tạo tầng `domain/application/repositories`, không chia feature thành sub-feature mới và không đổi business model.

---

## 3. Target structure — Kitsu module

Đường dẫn đích: `src/renderer/src/modules/Kitsu/`

```text
Kitsu/
├── Kitsu.tsx
├── index.ts
│
├── app/
│   └── shell/
│       ├── bell-menu.tsx
│       ├── chapter-switch.tsx
│       ├── crumb-menu.tsx
│       └── project-switch.tsx
│
├── assets/
│   └── logo.ts
│
├── features/
│   ├── chapter-workspace/
│   │   ├── components/
│   │   │   └── chapter-workspace-screen.tsx
│   │   ├── constants/
│   │   │   └── workspace.constants.ts
│   │   └── index.ts
│   │
│   ├── chapters/
│   │   ├── components/
│   │   │   ├── add-chapter-dialog.tsx
│   │   │   ├── add-volume-dialog.tsx
│   │   │   ├── chapters-tab.tsx
│   │   │   └── stage-pips.tsx
│   │   ├── infrastructure/
│   │   │   └── mock/
│   │   │       └── mock-chapter.data.ts
│   │   ├── utils/
│   │   │   └── chapter-progress.util.ts
│   │   └── index.ts
│   │
│   ├── characters/
│   │   ├── components/
│   │   │   └── characters-tab.tsx
│   │   ├── infrastructure/
│   │   │   └── mock/
│   │   │       └── mock-character.data.ts
│   │   ├── utils/
│   │   │   └── character.util.ts
│   │   └── index.ts
│   │
│   ├── glossary/
│   │   ├── components/
│   │   │   └── glossary-tab.tsx
│   │   └── index.ts
│   │
│   ├── jobs/
│   │   ├── components/
│   │   │   └── jobs-popover.tsx
│   │   └── index.ts
│   │
│   ├── library/
│   │   ├── components/
│   │   │   └── library-screen.tsx
│   │   ├── constants/
│   │   │   └── library.constants.ts
│   │   └── index.ts
│   │
│   ├── pages/
│   │   ├── components/
│   │   │   ├── bubble-boxes.tsx
│   │   │   ├── page-art.tsx
│   │   │   └── page-canvas.tsx
│   │   ├── constants/
│   │   │   ├── page-templates.constants.ts
│   │   │   └── sample-text.constants.ts
│   │   ├── infrastructure/
│   │   │   └── mock/
│   │   │       └── mock-page.data.ts
│   │   ├── utils/
│   │   │   ├── reading-order.util.ts
│   │   │   ├── text-fit.util.ts
│   │   │   └── typeset.util.ts
│   │   └── index.ts
│   │
│   ├── pipeline/
│   │   ├── components/
│   │   │   ├── gate.tsx
│   │   │   ├── stage-actions.tsx
│   │   │   ├── stage-footer.tsx
│   │   │   ├── stage-section.tsx
│   │   │   ├── stage-tiles.tsx
│   │   │   ├── stale-note.tsx
│   │   │   └── view-bar.tsx
│   │   ├── constants/
│   │   │   ├── pipeline-stages.constants.ts
│   │   │   └── stage-options.constants.ts
│   │   ├── stages/
│   │   │   ├── clean/
│   │   │   │   └── components/
│   │   │   │       └── clean-stage.tsx
│   │   │   ├── export/
│   │   │   │   └── components/
│   │   │   │       └── export-stage.tsx
│   │   │   ├── normalize/
│   │   │   │   └── components/
│   │   │   │       └── normalize-stage.tsx
│   │   │   ├── ocr/
│   │   │   │   └── components/
│   │   │   │       └── ocr-stage.tsx
│   │   │   ├── translate/
│   │   │   │   └── components/
│   │   │   │       ├── char-card.tsx
│   │   │   │       └── translate-stage.tsx
│   │   │   └── typeset/
│   │   │       └── components/
│   │   │           └── typeset-stage.tsx
│   │   ├── utils/
│   │   │   └── stage-progress.util.ts
│   │   └── index.ts
│   │
│   ├── projects/
│   │   ├── components/
│   │   │   ├── add-project-dialog.tsx
│   │   │   ├── cover.tsx
│   │   │   ├── dir-glyph.tsx
│   │   │   ├── project-covers-tab.tsx
│   │   │   ├── project-description.tsx
│   │   │   ├── project-detail-screen.tsx
│   │   │   ├── project-details-tab.tsx
│   │   │   └── project-files-tab.tsx
│   │   ├── constants/
│   │   │   └── project.constants.ts
│   │   ├── infrastructure/
│   │   │   └── mock/
│   │   │       ├── mock-project-extras.data.ts
│   │   │       └── mock-project.data.ts
│   │   ├── utils/
│   │   │   └── project-progress.util.ts
│   │   └── index.ts
│   │
│   ├── prompts/
│   │   ├── components/
│   │   │   ├── prompt-modal.tsx
│   │   │   └── prompts-tab.tsx
│   │   ├── constants/
│   │   │   └── prompt.constants.ts
│   │   ├── utils/
│   │   │   └── render-prompt.util.ts
│   │   └── index.ts
│   │
│   ├── settings/
│   │   ├── components/
│   │   │   └── settings-dialog.tsx
│   │   └── index.ts
│   │
│   └── sources/
│       ├── components/
│       │   └── sources-tab.tsx
│       ├── utils/
│       │   └── inbox.util.ts
│       └── index.ts
│
├── shared/
│   ├── components/
│   │   ├── buttons/
│   │   │   └── btn.tsx
│   │   ├── dialogs/
│   │   │   └── modal.tsx
│   │   ├── icons/
│   │   │   ├── icon-paths.ts
│   │   │   └── icon.tsx
│   │   ├── inputs/
│   │   │   ├── dropdown.tsx
│   │   │   ├── field.tsx
│   │   │   ├── range-slider.tsx
│   │   │   ├── segmented.tsx
│   │   │   ├── select.tsx
│   │   │   ├── tag-input.tsx
│   │   │   └── toggle.tsx
│   │   └── media/
│   │       ├── image-drop.tsx
│   │       └── picture.tsx
│   │
│   ├── constants/
│   │   └── language.constants.ts
│   │
│   ├── infrastructure/
│   │   └── filesystem/
│   │       ├── mock/
│   │       │   └── mock-filesystem.data.ts
│   │       └── filesystem.service.ts
│   │
│   ├── types/
│   │   └── kitsu.types.ts
│   │
│   └── utils/
│       ├── format.ts
│       ├── ids.ts
│       ├── math.ts
│       └── paths.ts
│
└── styles/
    └── app.styles.ts
```

### 3.1 Delta so với source

| Source | Target | Thay đổi |
|---|---|---|
| `app/App.jsx` | `Kitsu.tsx` | Chuyển root component lên module root; giữ nguyên component body và state lifecycle. |
| `app/main.jsx` | Không chuyển | Loại bỏ standalone `createRoot`; Electron renderer host chịu trách nhiệm mount module. |
| `app/shell/*.jsx` | `app/shell/*.tsx` | Giữ nguyên shell components và vị trí logic. |
| `assets/logo.js` | `assets/logo.ts` | Đổi extension, không sửa logo payload. |
| `features/**.jsx` | Cùng path với `.tsx` | Giữ component và feature hierarchy. |
| `features/**.js` | Cùng path với `.ts` | Giữ constants, mocks, utilities và barrels. |
| `shared/**.jsx` | Cùng path với `.tsx` | Giữ shared UI primitives. |
| `shared/**.js` | Cùng path với `.ts` | Giữ mock filesystem, constants và utilities. |
| `styles/app.styles.js` | `styles/app.styles.ts` | Đổi extension, giữ nguyên CSS string. |
| Chưa có root `index` | `index.ts` | Thêm public entry export `Kitsu`. |
| Chưa có shared types | `shared/types/kitsu.types.ts` | Chỉ thêm typed contracts tối thiểu được nhiều feature dùng chung. |

### 3.2 File/folder không được tạo

Không tạo các nhóm sau nếu không có requirement thực tế được xác minh:

- `agent/`, `tools/`, `prompts/` ở module root ngoài feature `features/prompts/` hiện có.
- `stores/`, `hooks/`, `services/` ở cấp module chỉ để giống Code.
- `domain/`, `application/`, `repositories/`, `adapters/` hoặc các tầng Clean Architecture mới.
- `api/`, `ipc/`, `database/`, `server/` hoặc backend integration.
- `kitsu.module.ts` nếu module loader không yêu cầu module definition riêng.
- Folder hoặc file placeholder không có implementation thực tế.

---

## 4. File conversion và TypeScript contracts

### 4.1 Extension conversion

| Source extension | Target extension | Quy tắc |
|---|---|---|
| `.jsx` | `.tsx` | Chuyển React component; thêm type cho props, event, refs và state khi cần. |
| `.js` | `.ts` | Chuyển data, constants, utility, service và barrel; giữ nguyên value/export semantics. |
| `app/App.jsx` | `Kitsu.tsx` | Đổi vị trí và component entry, không viết lại logic. |
| `app/main.jsx` | Không chuyển | Không mang ReactDOM mount vào module. |

Không rename hàng loạt file component sang PascalCase. Giữ nguyên kebab-case hiện tại để giảm import churn và giữ mapping source-target rõ ràng. Tên export component giữ nguyên như source (`Workspace`, `JobsPop`, `ProjectView`, `CharactersTab`, ...).

### 4.2 Type contracts

TypeScript migration phải tạo type rõ ràng ở đúng boundary, không ép toàn bộ source vào `any`.

- Type cho root app state: route, project/chapter/page, jobs, modal, toast, settings và app actions.
- Type cho props của các React components: `app`, `proj`, `ch`, `stage`, `pi`, `S`, callbacks và event handlers.
- Type cho mock records và các object được cập nhật bằng spread/setState.
- Type cho dynamic keys như pipeline stage, page state, route view, modal type và job state bằng union phù hợp với các giá trị thực tế của source.
- Type cho DOM refs (`HTMLInputElement`, `HTMLDivElement`, pointer/drag refs), clipboard, drag/drop và keyboard events.
- Dùng `React.CSSProperties` hoặc type CSS custom properties phù hợp cho inline style hiện tại; không xóa custom CSS variables để làm hài lòng type checker.
- Với dữ liệu mock, suy ra shape từ data source thực tế rồi khai báo type cần thiết; không tự bổ sung fields hoặc đổi default values.

`shared/types/kitsu.types.ts` chỉ chứa các type thực sự được nhiều feature sử dụng. Type chỉ dùng trong một component hoặc một feature nhỏ nên đặt cạnh file sử dụng, không tạo thêm `types/` folder cho mọi feature.

### 4.3 Hành vi không được thay đổi trong lúc thêm types

- Không đổi `useState` thành Zustand hoặc context.
- Không đổi callback signature theo ý muốn; chỉ khai báo type phù hợp với behavior đang có.
- Không đổi mutable/ref behavior chỉ để làm code trông “chuẩn” hơn.
- Không thêm validation mới làm thay đổi trường hợp dữ liệu được chấp nhận.
- Không thay `null`/`undefined`, giá trị mặc định, truthy/falsy checks hoặc fallback hiện tại trừ khi TypeScript bắt buộc và có thể giữ nguyên semantics.
- Không đổi state update order, timer duration, job progress formula hoặc random range.

### 4.4 Import resolution

Source dùng `@/` để trỏ vào root `temp/Kitsu/src`. Alias này không được giữ nguyên nếu trong Electron renderer nó có nghĩa khác.

Quy tắc:

1. Rebase mọi `@/assets`, `@/features`, `@/shared`, `@/styles` thành import nội bộ thuộc `modules/Kitsu`.
2. Ưu tiên relative import extensionless bên trong module, theo cách Code đang tổ chức import nội bộ.
3. Các import qua feature barrel trỏ tới `features/<name>/index.ts`; không bypass barrel nếu source vốn đang dùng barrel.
4. Relative imports giữ đúng relative target sau khi đổi extension và sau khi chuyển `App.jsx` lên module root.
5. Không thêm alias toàn cục `@/` mới cho riêng Kitsu vì có thể xung đột renderer alias.
6. Không để lại import trỏ về `temp/Kitsu`, `Kitsu_js_src` hoặc đường dẫn source ZIP.

### 4.5 React và DOM APIs

- Giữ các React hooks và component behavior hiện có.
- Không import `createRoot` trong module.
- Giữ `window.addEventListener`, `document.activeElement`, clipboard, drag/drop, `URL.createObjectURL` và timer theo behavior nguồn.
- Type cho ref/event không được kéo theo thay đổi UX.
- Chỉ thêm cleanup nếu source đã có cleanup tương ứng hoặc việc thiếu cleanup tạo lỗi trực tiếp do lifecycle module mới; không tự thay đổi thời gian/hành vi hiển thị.

---

## 5. MockData và fake behavior — bảo toàn bắt buộc

### 5.1 Mock data files

| Source file | Target file | Dữ liệu phải giữ |
|---|---|---|
| `features/projects/infrastructure/mock/mock-project.data.js` | `features/projects/infrastructure/mock/mock-project.data.ts` | `seedProjects` và toàn bộ project, chapter, volume, source, cover, inbox, pipeline data khởi tạo. |
| `features/projects/infrastructure/mock/mock-project-extras.data.js` | `features/projects/infrastructure/mock/mock-project-extras.data.ts` | Project extra/sample data đang sử dụng. |
| `features/chapters/infrastructure/mock/mock-chapter.data.js` | `features/chapters/infrastructure/mock/mock-chapter.data.ts` | Chapter mock factory/data như `mkChapters`. |
| `features/characters/infrastructure/mock/mock-character.data.js` | `features/characters/infrastructure/mock/mock-character.data.ts` | `seedChars` và character factory/data. |
| `features/pages/infrastructure/mock/mock-page.data.js` | `features/pages/infrastructure/mock/mock-page.data.ts` | `genPages`, page seed generation và các default page/bubble/layer values. |
| `shared/infrastructure/filesystem/mock/mock-filesystem.data.js` | `shared/infrastructure/filesystem/mock/mock-filesystem.data.ts` | `MOCK_DISK`, `MOCK_PARENTS`, `MOCK_RAW_FOLDERS`. |

Không chỉnh data để “thực tế hơn”, không bỏ sample records, không đổi IDs/paths/text, không chuyển mock thành API fixtures khác.

### 5.2 Mock filesystem

Giữ nguyên `shared/infrastructure/filesystem/filesystem.service.ts` sau khi chuyển:

- `log` giữ kiểu và giới hạn số entry như source.
- `writeJSON(path, data)` tiếp tục ghi metadata vào log, không ghi file thật.
- `renameFolder(from, to, { locked })` tiếp tục mô phỏng lỗi locked và trả target path.
- `readJSON()` tiếp tục trả `null`.
- Không thêm `readFile`, `writeFile`, `listDirectory`, Electron `codeApi` hoặc IPC methods.

### 5.3 Fake pipeline và timer behavior

Giữ nguyên:

- Job start/cancel/finish lifecycle.
- Progress update interval và cách tính `pct` dựa trên `ms`.
- OCR/clean/translate/typeset mock completion và delayed state changes.
- Stale state của các stage phía sau khi stage trước thay đổi.
- `scanSources`/`scanAll` simulation và random file count.
- Toast lifetime, popover delays, dialog delays và random cover hue/seed.
- Handoff giữa các tab/stages và điều kiện khóa stage.

Không biến các simulation thành tiến trình chạy thật hoặc thêm loading workflow mới.

### 5.4 Ảnh và file input

- `ImageDrop` tiếp tục nhận local image bằng `URL.createObjectURL`.
- Paste/drop file và paste URL tiếp tục có cùng điều kiện và callback data.
- Không thêm network fetch/download thật hoặc upload service.
- `project-covers-tab` giữ nguyên paste handler và semantics tạo cover record.
- Không revoke object URL hoặc thay image lifecycle nếu điều đó làm thay đổi behavior source; chỉ xử lý khi host có yêu cầu rõ ràng và có thể bảo toàn kết quả hiển thị.

---

## 6. UI/UX parity — nguyên tắc chuyển nguyên trạng

### 6.1 Component và layout

- Giữ nguyên JSX tree, DOM hierarchy, class names, semantic elements và aria attributes.
- Giữ nguyên layout dimensions, grid templates, responsive breakpoints, filmstrip, splitter, modal, popover và toolbar.
- Không đổi tên CSS classes hoặc gom component.
- Không thay component bằng shadcn/Radix hoặc component có sẵn của Electron.
- Không chuyển inline CSS thành Tailwind hoặc CSS modules.

### 6.2 Styles

`styles/app.styles.js` chuyển thành `styles/app.styles.ts`:

- Giữ nguyên toàn bộ CSS string, bao gồm Google Fonts `@import`, CSS variables, selectors, media queries, animations và reduced-motion rule.
- Giữ cách inject `<style>{css}</style>` trong root component.
- Không chuyển sang global stylesheet của toàn ứng dụng nếu chưa có yêu cầu tích hợp cụ thể; tránh CSS leakage giữa Kitsu và các module khác.
- Không format/rewrite CSS hoặc đổi tokens trong migration.

### 6.3 Interaction

Bảo toàn các tương tác được source triển khai, bao gồm nhưng không giới hạn:

- Breadcrumb navigation, project/chapter switching, stage navigation và Alt + Arrow navigation.
- Dialog open/close, modal flows, dropdown, popover và Jobs panel.
- Drag/drop, pointer resize, file picker, clipboard paste, image URL input.
- Keyboard shortcuts, active element guard và focus behavior.
- Stage gating, job cancel, toast feedback, progress indicators và saved indicator.
- Library view, project tabs, chapter workspace, page navigation và editing controls.

### 6.4 Nội dung giao diện

Không sửa:

- Text, labels, placeholder, tooltip, title, aria-label hoặc error message.
- Logo, icon path, glyph, color, font, spacing và visual states.
- Default settings, default selected tab, route defaults và seed data.
- UI copy thể hiện trạng thái giả lập như “Saved”, “Downloaded”, “Scanning” hoặc job completion.

---

## 7. Migration PLAN — các phase thực hiện

> **Nguyên tắc:** triển khai theo dependency: xác minh host boundary → tạo module entry → chuyển shared/data → chuyển feature components → nối vào Electron host. Không rewrite logic/UI trong lúc migration. Không yêu cầu test suite hoặc test task sau mỗi phase.

### Phase 0 — Working tree inventory & module integration audit

**Mục tiêu:** xác định chính xác cách Kitsu được mount vào Electron renderer trước khi di chuyển source.

Tasks:

1. Kiểm tra `src/renderer/src/modules/Code/` trong working tree thật để xác minh cấu trúc có khớp `Code.zip`, nhất là `Code.tsx`, `index.ts` và convention export.
2. Tìm module launcher/registry/router hiện đang import và mount Code; xác minh cách module được hiển thị hoặc mở trong ứng dụng.
3. Kiểm tra renderer `tsconfig`, JSX transform, strictness, path aliases và package dependencies.
4. Xác minh React/ReactDOM versions và quy tắc CSS/style isolation của renderer host.
5. Lập danh sách 100 source files từ `temp/Kitsu/src` và xác nhận mapping source-target theo target tree tại Section 3.
6. Xác minh không có source ngoài ZIP đang được `Kitsu_js_src` tham chiếu; ghi rõ mọi external dependency nếu tìm thấy trong working tree.
7. Chốt việc có cần module registration metadata hay chỉ cần import `Kitsu` qua module launcher hiện có.

**Không làm trong Phase 0:** không sửa source, không chuyển logic, không thêm registry/API/IPC, không tạo file placeholder.

**Kết quả:** có mapping nguồn-đích; biết chính xác entry point và import contract để mount Kitsu; không còn phỏng đoán về alias hoặc host integration.

### Phase 1 — Kitsu module scaffold và root entry

**Mục tiêu:** tạo module root theo convention của Code mà không thay đổi app behavior.

Tasks:

1. Tạo `src/renderer/src/modules/Kitsu/` và các folder thực sự có trong target tree.
2. Chuyển `app/App.jsx` thành `Kitsu.tsx` ở module root.
3. Giữ nguyên component body, state, functions, effects, timers, event listeners và JSX render; chỉ đổi tên export phù hợp module entry.
4. Cập nhật các imports từ `./shell/*` thành `./app/shell/*` do root component đổi vị trí.
5. Tạo `index.ts` export named component `Kitsu` và default export chỉ khi convention module host cần.
6. Không chuyển `app/main.jsx`; không gọi `createRoot` bên trong Kitsu.
7. Giữ bốn shell components trong `app/shell/`, đổi extension sang `.tsx` và giữ behavior.
8. Chưa kết nối API hoặc Code services.

**Kết quả:** Kitsu có entry component và public barrel tương tự module Code; root component vẫn là cùng ứng dụng Kitsu.

### Phase 2 — Shared foundation, assets, styles và mock infrastructure

**Mục tiêu:** chuyển các nền tảng dùng chung để các feature có thể import trực tiếp từ module mới.

Tasks:

1. Chuyển `assets/logo.js` thành `assets/logo.ts`, bảo toàn chính xác payload và export `LOGO`.
2. Chuyển `styles/app.styles.js` thành `styles/app.styles.ts`, giữ nguyên CSS string.
3. Chuyển toàn bộ `shared/components/` từ JSX sang TSX: buttons, dialogs, icons, inputs và media.
4. Chuyển `shared/constants/language.constants.js` thành `.ts`.
5. Chuyển `shared/utils/` gồm `format`, `ids`, `math`, `paths` sang `.ts`.
6. Chuyển mock filesystem data và `filesystem.service.js` sang `.ts`, giữ nguyên mock behavior.
7. Tạo `shared/types/kitsu.types.ts` cho contracts được nhiều feature dùng chung; không tạo type layers dư thừa.
8. Rebase imports nội bộ `@/shared/*`, `@/assets/*`, `@/styles/*` sang path bên trong module Kitsu.

**Kết quả:** shared layer, logo, styles và mock filesystem có thể được sử dụng trong module TSX mà không phụ thuộc source alias cũ.

### Phase 3 — Feature data, constants, utilities và barrels

**Mục tiêu:** chuyển toàn bộ file JavaScript thuần của 12 feature sang TypeScript, giữ nguyên output và exports.

Tasks:

1. Chuyển tất cả `features/**/constants/*.js` sang `.ts`.
2. Chuyển tất cả `features/**/utils/*.js` sang `.ts`.
3. Chuyển toàn bộ `features/**/infrastructure/mock/*.js` sang `.ts` và giữ nguyên mock records/factories.
4. Chuyển 12 feature `index.js` sang `index.ts`; cập nhật export paths sang `.tsx`/`.ts` target.
5. Giữ nguyên tên export đang được consumer sử dụng, bao gồm `seedProjects`, `projProg`, `seedChars`, `mkChapters`, `chProg`, `firstOpen`, `STAGES`, `defaultCfg`, `stagesFor`, `stageOf`, `stagePct`, `FONTS`, `genPages`, `SFXS`, `SRC`, `sfxTable`, `trTable`, `sortBubbles`, `autoTypeset`, `defaultPrompts` và `rawNew`.
6. Bổ sung types cho data records theo shape thực tế, không thay đổi dữ liệu hoặc default values.
7. Chuyển các imports alias `@/features/*` sang feature-relative imports hoặc relative barrel imports bên trong Kitsu.

**Kết quả:** các constants, helpers, mock data và feature barrels được chuyển sang TypeScript với API export tương thích.

### Phase 4 — Feature React components và pipeline UI

**Mục tiêu:** chuyển toàn bộ React components còn lại sang TSX, giữ nguyên UI/UX và behavior.

Tasks:

1. Chuyển `chapter-workspace`, `chapters`, `characters`, `glossary`, `jobs`, `library`, `pages`, `pipeline`, `projects`, `prompts`, `settings` và `sources` components sang `.tsx`.
2. Giữ nguyên JSX markup, DOM structure, CSS classes, inline style, props flow, callbacks và hooks.
3. Bổ sung props types cho `app`, `proj`, `ch`, `stage`, `pi`, page/stage state, modal và các callbacks.
4. Bổ sung DOM event types cho pointer, keyboard, paste, drag/drop, file input và form controls.
5. Giữ nguyên cách state được truyền từ root `Kitsu.tsx` xuống feature components; không tự tạo context/store để thay props hiện tại.
6. Chỉ thêm shared type khi nhiều feature cần cùng một contract; không di chuyển component hoặc mock data sang feature khác.
7. Giữ nguyên component export names và file paths ngoài extension.
8. Sửa tất cả imports `.jsx`/`.js` và source aliases về module-local imports.

**Kết quả:** toàn bộ component UI của Kitsu chạy dưới TSX; không thay đổi trải nghiệm hoặc luồng thao tác.

### Phase 5 — Module integration và migration cleanup

**Mục tiêu:** kết nối Kitsu vào Electron renderer bằng module entry đã xác minh và dọn các đường dẫn source cũ.

Tasks:

1. Expose `Kitsu` thông qua `modules/Kitsu/index.ts`.
2. Cập nhật đúng launcher/registry/router hiện có để Electron có thể mount Kitsu; chỉ thực hiện nếu Phase 0 xác định có điểm đăng ký bắt buộc.
3. Không thêm `kitsu.module.ts` nếu module host không yêu cầu contract đó.
4. Đảm bảo không còn import `@/` trỏ nhầm ra ngoài module Kitsu.
5. Đảm bảo không còn import `.jsx`/`.js` tới source đã chuyển.
6. Loại bỏ standalone `app/main.jsx` khỏi module; không để Kitsu tạo React root riêng.
7. Không để đường dẫn `temp/Kitsu`, `Kitsu_js_src.zip` hoặc source directory cũ xuất hiện trong runtime imports.
8. Giữ nguyên tất cả feature exports và mock infrastructure.
9. Không sửa Code module, main/preload hoặc host API nếu không liên quan trực tiếp đến mount contract đã xác minh.

**Kết quả:** Electron renderer có thể mở Kitsu như một module độc lập; Kitsu không phụ thuộc source ZIP hoặc standalone React bootstrap.

---

## 8. File mapping catalog

### 8.1 Root và app shell

| Source | Target | Action |
|---|---|---|
| `app/App.jsx` | `Kitsu.tsx` | MOVE + JSX→TSX; giữ nguyên component body. |
| `app/main.jsx` | — | REMOVE FROM MODULE; standalone ReactDOM mount không thuộc module. |
| `app/shell/bell-menu.jsx` | `app/shell/bell-menu.tsx` | JSX→TSX. |
| `app/shell/chapter-switch.jsx` | `app/shell/chapter-switch.tsx` | JSX→TSX. |
| `app/shell/crumb-menu.jsx` | `app/shell/crumb-menu.tsx` | JSX→TSX. |
| `app/shell/project-switch.jsx` | `app/shell/project-switch.tsx` | JSX→TSX. |
| — | `index.ts` | NEW; public module export. |

### 8.2 Feature files

| Feature | Source files cần chuyển | Target rule |
|---|---:|---|
| `chapter-workspace` | 3 | Giữ toàn bộ paths; `.jsx`→`.tsx`, `.js`→`.ts`. |
| `chapters` | 7 | Giữ components, mock folder, progress utility và barrel. |
| `characters` | 4 | Giữ component, mock folder, utility và barrel. |
| `glossary` | 2 | Giữ component và barrel. |
| `jobs` | 2 | Giữ popover và barrel. |
| `library` | 3 | Giữ screen, constants và barrel. |
| `pages` | 10 | Giữ components, constants, page mock, utilities và barrel. |
| `pipeline` | 18 | Giữ stage components, translate char card, shared pipeline components, constants, progress utility và barrel. |
| `projects` | 13 | Giữ project components, mock project data, constants, progress utility và barrel. |
| `prompts` | 5 | Giữ prompt components, constants, renderer utility và barrel. |
| `settings` | 2 | Giữ settings dialog và barrel. |
| `sources` | 3 | Giữ sources tab, inbox utility và barrel. |

### 8.3 Shared files

| Source | Target | Action |
|---|---|---|
| `shared/components/buttons/btn.jsx` | `shared/components/buttons/btn.tsx` | JSX→TSX. |
| `shared/components/dialogs/modal.jsx` | `shared/components/dialogs/modal.tsx` | JSX→TSX. |
| `shared/components/icons/icon.jsx` | `shared/components/icons/icon.tsx` | JSX→TSX. |
| `shared/components/icons/icon-paths.js` | `shared/components/icons/icon-paths.ts` | JS→TS; giữ nguyên path definitions. |
| `shared/components/inputs/*.jsx` | Cùng paths với `.tsx` | Chuyển dropdown, field, range-slider, segmented, select, tag-input và toggle. |
| `shared/components/media/*.jsx` | Cùng paths với `.tsx` | Chuyển image-drop và picture. |
| `shared/constants/language.constants.js` | `shared/constants/language.constants.ts` | JS→TS. |
| `shared/infrastructure/filesystem/filesystem.service.js` | `shared/infrastructure/filesystem/filesystem.service.ts` | JS→TS; giữ mock adapter. |
| `shared/infrastructure/filesystem/mock/mock-filesystem.data.js` | `shared/infrastructure/filesystem/mock/mock-filesystem.data.ts` | JS→TS; giữ mock data. |
| `shared/utils/*.js` | Cùng paths với `.ts` | Chuyển format, ids, math và paths. |
| — | `shared/types/kitsu.types.ts` | NEW nếu các app/domain types được nhiều feature sử dụng. |
| `assets/logo.js` | `assets/logo.ts` | JS→TS, giữ nguyên payload. |
| `styles/app.styles.js` | `styles/app.styles.ts` | JS→TS, giữ nguyên CSS string. |

---

## 9. SOLID và Clean Code rules trong phạm vi migration

Đây không phải phase tái kiến trúc. Chỉ áp dụng các quy tắc dưới đây khi chúng không làm thay đổi behavior:

### S — Single Responsibility

- Giữ đúng trách nhiệm component/helper hiện tại.
- Không tách component lớn hoặc gom component nhỏ trong migration này.
- Root `Kitsu.tsx` tiếp tục quản lý app state như source; không tách state orchestration sang service/store.

### O — Open/Closed

- Module Kitsu được đóng gói độc lập qua `index.ts`.
- Không mở rộng Code module hoặc thêm điều kiện Kitsu vào Code-specific logic.
- Không tạo extension points/registry nếu Kitsu hiện không cần.

### L — Liskov Substitution

- Components sau chuyển đổi phải nhận cùng props và trả cùng UI/interaction như source.
- Mock adapters tiếp tục đáp ứng cùng behavior hiện tại.

### I — Interface Segregation

- Props chỉ khai báo fields được component dùng.
- Type contracts được chia theo model thực tế; không tạo một interface khổng lồ chứa mọi loại data nếu không cần.

### D — Dependency Inversion

- Kitsu phụ thuộc shared code nội bộ của chính module.
- Không phụ thuộc Code module hoặc Electron API cho các behavior đang là mock.
- Nếu sau này có filesystem thật, đó là một task tích hợp riêng; không nằm trong migration này.

### Clean Code conventions

- Giữ tên file hiện tại, chỉ đổi extension trừ `App.jsx`→`Kitsu.tsx`.
- Giữ export names và barrel boundaries hiện có.
- Dùng explicit types cho props, state models và event handlers.
- Không dùng `any` tràn lan; không thay bằng abstraction phức tạp hơn mức source cần.
- Không thêm comment giải thích code hiển nhiên hoặc sửa comment source nếu không liên quan.
- Không format lại toàn bộ file hoặc thay đổi whitespace không cần thiết.

---

## 10. Definition of Done

- [ ] Module tồn tại tại `src/renderer/src/modules/Kitsu/`.
- [ ] Root component `Kitsu.tsx` được chuyển trực tiếp từ `app/App.jsx`.
- [ ] `index.ts` export Kitsu theo contract của renderer host.
- [ ] `app/main.jsx` không được đưa vào module và không có `createRoot` bên trong Kitsu.
- [ ] 55 file JSX còn lại đã chuyển thành TSX.
- [ ] 44 file JS đã chuyển thành TS; root `index.ts` là file TS bổ sung.
- [ ] Tất cả 12 feature được giữ nguyên và có đủ source files tương ứng.
- [ ] Toàn bộ shared components, assets, CSS, constants, utilities và mock infrastructure được chuyển đầy đủ.
- [ ] Mọi import alias `@/` đã được rebase vào module Kitsu; không trỏ về source ZIP.
- [ ] Không còn import `.jsx`/`.js` tới files đã chuyển.
- [ ] Props, state models, event handlers và refs có TypeScript types phù hợp; không dùng `any` để bỏ qua phần lớn migration.
- [ ] Mock data giữ nguyên nội dung, IDs, values, defaults và generation behavior.
- [ ] `fsAdapter` vẫn là mock virtual filesystem; không gọi filesystem thật hoặc IPC.
- [ ] Timer, random, job progress, toast, pipeline stage transitions và source scan simulation giữ nguyên behavior.
- [ ] UI, UX, CSS, responsive behavior, labels, icons, keyboard shortcuts, drag/drop và clipboard behavior không bị thay đổi có chủ đích.
- [ ] Không thêm API/backend/LLM/filesystem thật, stores hoặc business layers mới.
- [ ] Không có dependency từ Kitsu sang `modules/Code`.
- [ ] Electron host mount Kitsu qua integration point thực tế đã được xác minh.
- [ ] Không còn standalone bootstrap hoặc source path tham chiếu `temp/Kitsu` trong module.

---

## 11. Những điều không được làm

1. Không thay đổi logic hoặc business behavior chỉ để code TypeScript “đẹp hơn”.
2. Không redesign UI, UX, layout, responsive behavior, styles, icons hoặc wording.
3. Không xóa, rút gọn, thay thế hoặc tự tạo lại mock data.
4. Không chuyển mock filesystem thành Electron filesystem, `codeApi`, IPC hoặc backend API.
5. Không thay mock OCR/clean/normalize/translate/typeset/export bằng implementation thật.
6. Không thêm localStorage, database, Zustand store hoặc persistence thật.
7. Không chuyển root state từ React hooks sang context/store.
8. Không import Code module components, stores, services hoặc tool registry.
9. Không tạo `code.module.ts` equivalent nếu Kitsu không cần Zen tool/prompt registration.
10. Không tạo `app/main.tsx` hoặc gọi `createRoot` bên trong module.
11. Không giữ alias `@/` nếu nó trỏ ra ngoài module Kitsu hoặc gây xung đột với renderer alias.
12. Không rename hàng loạt component/files; giữ mapping và export names hiện tại.
13. Không chia nhỏ hoặc restructure business features ngoài target tree đã chốt.
14. Không thêm IPC names, main-process handlers, preload APIs hoặc host capabilities chưa được xác minh.
15. Không thay đổi timer duration, progress formula, random range, fallback values hoặc order của state updates.
16. Không thay đổi semantics của file paste/drop, URL handling hoặc object URLs.
17. Không tạo placeholder files, empty folders hoặc architecture layers không có implementation.
18. Không tạo test suite hoặc yêu cầu chạy test sau từng phase; phạm vi PLAN là chuyển đổi source và tích hợp module.

---

## 12. Kết quả mong đợi

Sau khi hoàn tất:

- Kitsu được đóng gói thành module độc lập tại `src/renderer/src/modules/Kitsu/`.
- Cấu trúc module tuân theo entry convention phù hợp của Code (`Kitsu.tsx` + `index.ts`) nhưng giữ feature topology vốn có của Kitsu.
- 55 React source files dùng `.tsx`; 44 JavaScript source files dùng `.ts`; có thêm root `index.ts`.
- Toàn bộ 12 feature, shared UI, assets, styles, mock data và virtual filesystem được bảo toàn.
- `app/App.jsx` trở thành `Kitsu.tsx`; `app/main.jsx` được loại khỏi module vì Electron host chịu trách nhiệm mount.
- Kitsu chạy trong Electron renderer mà không phụ thuộc vào `temp/Kitsu`, không phụ thuộc Code module và không cần standalone React root.
- Không có thay đổi có chủ đích đối với logic, UI, UX, tính năng hoặc mock behavior hiện tại.

**Đây là migration JavaScript → TypeScript/TSX và standalone app → Electron module; không phải redesign, feature development hoặc business restructuring.**
