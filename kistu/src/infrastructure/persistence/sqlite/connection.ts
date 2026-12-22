import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

// Chỉ nối thêm phần tử mới, không sửa migration đã phát hành.
const MIGRATIONS = [
  `CREATE TABLE jobs (
     job_id TEXT PRIMARY KEY,
     project_id TEXT NOT NULL,
     chapter_id TEXT NOT NULL,
     stage TEXT NOT NULL,
     status TEXT NOT NULL,
     progress INTEGER NOT NULL DEFAULT 0,
     created_at TEXT NOT NULL,
     started_at TEXT,
     finished_at TEXT,
     input_version INTEGER NOT NULL,
     config_snapshot TEXT NOT NULL,
     error_summary TEXT,
     cancellation_requested INTEGER NOT NULL DEFAULT 0,
     retry_count INTEGER NOT NULL DEFAULT 0
   );
   CREATE UNIQUE INDEX jobs_one_active ON jobs (chapter_id, stage)
     WHERE status IN ('queued', 'running', 'cancelling');
   CREATE INDEX jobs_by_project ON jobs (project_id, created_at);
   CREATE TABLE notifications (
     id TEXT PRIMARY KEY,
     kind TEXT NOT NULL,
     message TEXT NOT NULL,
     created_at TEXT NOT NULL,
     read_at TEXT
   );`,
  `CREATE TABLE projects (
     folder TEXT PRIMARY KEY,
     path TEXT NOT NULL UNIQUE
   );`,
];

export function openDatabase(dbPath: string): Database.Database {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('busy_timeout = 5000');

  db.transaction(() => {
    const version = db.pragma('user_version', { simple: true }) as number;
    MIGRATIONS.slice(version).forEach((sql) => db.exec(sql));
    if (version < MIGRATIONS.length) db.pragma(`user_version = ${MIGRATIONS.length}`);
  }).immediate();

  return db;
}