import fs from 'fs';
import path from 'path';
import BetterSqlite3 from 'better-sqlite3';

export class PhantomaDatabase {
  readonly db: BetterSqlite3.Database;

  constructor(file: string) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    this.db = new BetterSqlite3(file);
    this.db.pragma('journal_mode = WAL');
    this.dropLegacyEmulateTables();
    this.db.exec(`CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
)`);
  }

  close(): void {
    this.db.close();
  }

  private dropLegacyEmulateTables(): void {
    const tables = this.db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'emulate\\_%' ESCAPE '\\'")
      .all() as { name: string }[];
    if (!tables.length) return;
    this.db.pragma('foreign_keys = OFF');
    this.db.transaction(() => {
      tables.forEach(({ name }) => this.db.exec(`DROP TABLE IF EXISTS "${name.replace(/"/g, '""')}"`));
    })();
    this.db.pragma('foreign_keys = ON');
  }
}