/**
 * ------------------------------------------------------------------
 * SQLite IPC Handlers
 * ------------------------------------------------------------------
 * Liệt kê và đọc các file SQLite trong ~/.phantoma.
 * Entry point: setupSqliteHandlers().
 * ------------------------------------------------------------------
 */
import { ipcMain } from 'electron';
import { promises as fs } from 'fs';
import { homedir } from 'os';
import { join, relative, sep } from 'path';
import initSqlJs from 'sql.js';
import { logger } from '../../utils/logger';

const ROOT = join(homedir(), '.phantoma');
const ROW_LIMIT = 500;
const SQLITE_MAGIC = 'SQLite format 3\0';

interface SqlFile {
  id: string;
  group: string;
  name: string;
  path: string;
  exists: boolean;
}

const toId = (p: string) => relative(ROOT, p).split(sep).join('/');

async function listSqlFiles(): Promise<SqlFile[]> {
  const dirents = await fs.readdir(ROOT, { recursive: true, withFileTypes: true }).catch(() => []);
  return dirents
    .filter((d) => d.isFile() && d.name.endsWith('.sql'))
    .map((d) => {
      const path = join(d.parentPath, d.name);
      const group = relative(ROOT, d.parentPath).split(sep).join('/') || 'phantoma';
      return { id: toId(path), group, name: d.name, path, exists: true };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

let sqlPromise: ReturnType<typeof initSqlJs> | null = null;
const getSql = () => (sqlPromise ??= initSqlJs());

const quoteIdent = (name: string) => `"${name.replace(/"/g, '""')}"`;

const toCell = (v: unknown): unknown => (v instanceof Uint8Array ? `<blob ${v.length} bytes>` : v);

async function readSqlFile(id: string) {
  const file = (await listSqlFiles()).find((f) => f.id === id);
  if (!file) return { error: 'File không nằm trong danh sách cho phép' };

  const buf = await fs.readFile(file.path);
  const SQL = await getSql();
  const isSqlite = buf.subarray(0, 16).toString('latin1') === SQLITE_MAGIC;
  const db = isSqlite ? new SQL.Database(new Uint8Array(buf)) : new SQL.Database();
  try {
    if (!isSqlite) db.exec(buf.toString('utf8'));
    const names = (
      db.exec(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      )[0]?.values ?? []
    ).map((r) => String(r[0]));

    const tables = names.map((name) => {
      const q = quoteIdent(name);
      const total = Number(db.exec(`SELECT COUNT(*) FROM ${q}`)[0]?.values[0][0] ?? 0);
      const res = db.exec(`SELECT * FROM ${q} LIMIT ${ROW_LIMIT}`)[0];
      const columns =
        res?.columns ??
        (db.exec(`PRAGMA table_info(${q})`)[0]?.values ?? []).map((r) => String(r[1]));
      const rows = (res?.values ?? []).map((r) => r.map(toCell));
      return { name, columns, rows, total };
    });
    return { id, path: file.path, size: buf.length, format: isSqlite ? 'sqlite' : 'dump', tables };
  } finally {
    db.close();
  }
}

export function setupSqliteHandlers(): void {
  ipcMain.handle('sqlview:list', async () => listSqlFiles());

  ipcMain.handle('sqlview:read', async (_event, id: string) => {
    try {
      return await readSqlFile(id);
    } catch (e: any) {
      logger.error('[sqlview:read] Error:', e);
      return { error: e.message || String(e) };
    }
  });
}
