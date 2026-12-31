# Phantoma Server — Architecture

Express + TypeScript. Thư mục này là nội dung của `src/`.

## Cấu trúc

| Thư mục | Vai trò |
|---|---|
| `main.ts` | Entry point: Welcome UI → container → listen → shutdown |
| `app.ts` | Express app factory (CORS → body → logger → routes → 404 → error) |
| `bootstrap/` | `container.ts` (DI, nối toàn bộ service), `server.ts` (listen, shutdown, guards) |
| `config/` | `env.config.ts` (parse env), `paths.config.ts` (đường dẫn dữ liệu), `index.ts` |
| `constants/` | Hằng số theo miền: http, browser, system |
| `api/controllers` | Nhận request → gọi service → `sendSuccess` |
| `api/middleware` | async-handler, error-handler, request-logger, local-only |
| `api/routes` | Khai báo route |
| `services/system` | Liệt kê cổng cho gateway |
| `startup/` | `welcome.screen.ts`, `preferences.store.ts` |
| `errors/` | `AppError` (mang HTTP status) |
| `types/` | Kiểu dữ liệu dùng chung (`system.type.ts` là hợp đồng API cho modal) |
| `utils/` | Hàm tiện ích thuần (logger, process, network, file, number...) |

Luồng: `route → controller → service → SystemProbeService → OS`. Service chỉ nhận dependency qua constructor (xem `container.ts`).

## System Monitor

`SystemProbeService` là lớp duy nhất gọi `systeminformation` / lệnh hệ thống, mỗi nguồn có `TtlCache`.
`SystemMonitorService` lấy mẫu mỗi `SYSTEM_SAMPLE_INTERVAL_MS`, giữ 60 mẫu, **chỉ chạy khi có người xem**
(SSE hoặc request REST gần đây; tự dừng sau 15s), trừ khi `SYSTEM_MONITOR_AUTOSTART=true`.

Đơn vị: bytes, bytes/giây (`*Bps`), °C (`*C`), W (`*W`), epoch ms (`ts`). Không đọc được → `null` / mảng rỗng (không giả lập số liệu).

System Monitor và Browser fork đã chuyển sang `src/main` (IPC `system:*`, `browser:*`).
