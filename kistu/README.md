# Kitsu Server

```bash
npm install
npm run build
KITSU_TOKEN=dev KITSU_DATA_DIR=/tmp/kitsu npm start
npm run start:worker
```

- Chỉ bind loopback; mọi request `/api/v1` cần `Authorization: Bearer <token>`.
- Biến môi trường (không tự nạp file `.env`): `KITSU_HOST` (127.0.0.1), `KITSU_PORT` (3065), `KITSU_TOKEN` (bắt buộc), `KITSU_DATA_DIR` (bắt buộc), `KITSU_ALLOWED_ORIGINS`, `KITSU_WORKER_POLL_MS` (1000), `KITSU_LIBRARY_ROOT`.
- Trong app, Electron main tự khởi chạy server từ `kistu/dist`, nên cần build trước.
## Native module

`better-sqlite3` phải khớp ABI của nơi chạy server:

- Chạy trong app (kể cả `npm run dev` của app): `npm run rebuild:electron`.
- Chạy độc lập bằng Node (`npm start`, `npm run dev`): `npm rebuild better-sqlite3`.

Sau `npm install` cần chạy lại lệnh rebuild cho Electron. Script ghim version Electron của app; đổi Electron thì sửa script.
