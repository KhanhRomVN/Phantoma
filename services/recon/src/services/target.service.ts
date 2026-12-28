import fs from 'fs';
import os from 'os';
import path from 'path';

const TARGET_ID_PATTERN = /^[A-Za-z0-9_-]+$/;
const RECON_FILE_PATTERN = /\.recon$/;
const TEXT_EXTS = new Set([
  'md', 'txt', 'json', 'js', 'ts', 'tsx', 'jsx', 'css', 'html', 'csv', 'xml', 'yml', 'yaml',
]);
const MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  pdf: 'application/pdf',
};

export interface ReconFsEntry {
  path: string;
  size: number;
  modified: string;
  content?: string;
  base64?: string;
  mime?: string;
}

export interface ReconTargetRecord {
  id: string;
  title: string;
  targetType: string;
  updated: string;
  createdAt: string;
}

function getReconRoot(): string {
  return path.join(os.homedir(), '.phantoma', 'recon');
}

function getTargetDir(targetId: string): string {
  if (!TARGET_ID_PATTERN.test(targetId)) {
    throw new Error(`Invalid target id: ${targetId}`);
  }
  return path.join(getReconRoot(), targetId);
}

function writeFileAtomic(filePath: string, content: string): void {
  const tmpPath = `${filePath}.tmp`;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(tmpPath, content, 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function parseIndexMeta(content: string): { title: string; targetType: string; updated: string } {
  const result = { title: '', targetType: 'other', updated: '' };
  const lines = content.split('\n');
  if (lines[0]?.trim() !== '---') return result;
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === '---') break;
    const m = /^([A-Za-z_]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const [, key, value] = m;
    if (key === 'title') result.title = value.trim();
    else if (key === 'target_type') result.targetType = value.trim();
    else if (key === 'updated') result.updated = value.trim();
  }
  return result;
}

function buildIndexTemplate(title: string): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return [
    '---',
    'recon: 1.0',
    'type: index',
    `title: ${title}`,
    'target_type: other',
    'tags:',
    `updated: ${stamp}`,
    'theme:',
    '  preset: ember',
    '  mode: dark',
    '---',
    '',
    '# Header',
    '@box w=10 ui=kv',
    '',
    'entities: 0',
    'sources_used: 0',
    '',
  ].join('\n');
}

class TargetService {
  public listTargets(): ReconTargetRecord[] {
    const root = getReconRoot();
    if (!fs.existsSync(root)) return [];

    const records: ReconTargetRecord[] = [];
    for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const id = entry.name;
      const indexPath = path.join(root, id, '_index.recon');
      if (!fs.existsSync(indexPath)) continue;

      try {
        const meta = parseIndexMeta(fs.readFileSync(indexPath, 'utf-8'));
        records.push({
          id,
          title: meta.title || id,
          targetType: meta.targetType || 'other',
          updated: meta.updated,
          createdAt: fs.statSync(indexPath).birthtime.toISOString(),
        });
      } catch (err) {
        console.error(`[TargetService] Failed to read target ${id}:`, err);
      }
    }

    records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return records;
  }

  public createTarget(): ReconTargetRecord {
    const now = new Date();
    const id = `target-${now.getTime()}`;
    const title = now.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    writeFileAtomic(path.join(getTargetDir(id), '_index.recon'), buildIndexTemplate(title));

    return { id, title, targetType: 'other', updated: '', createdAt: now.toISOString() };
  }

  public readTargetFiles(targetId: string): Record<string, string> {
    const dir = getTargetDir(targetId);
    const result: Record<string, string> = {};
    if (!fs.existsSync(dir)) return result;

    const walk = (current: string) => {
      for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
        const full = path.join(current, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (RECON_FILE_PATTERN.test(entry.name)) {
          result[entry.name] = fs.readFileSync(full, 'utf-8');
        }
      }
    };
    walk(dir);
    return result;
  }

  public writeTargetFile(targetId: string, fileName: string, content: string): void {
    if (!RECON_FILE_PATTERN.test(fileName) || fileName.includes('/') || fileName.includes('\\')) {
      throw new Error(`Invalid recon file name: ${fileName}`);
    }
    writeFileAtomic(path.join(getTargetDir(targetId), fileName), content);
  }

  public readTargetFs(targetId: string): ReconFsEntry[] {
    const filesDir = path.join(getTargetDir(targetId), 'files');
    const result: ReconFsEntry[] = [];
    if (!fs.existsSync(filesDir)) return result;

    const walk = (current: string) => {
      for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
        const full = path.join(current, entry.name);
        if (entry.isDirectory()) {
          walk(full);
          continue;
        }
        const rel = path.relative(filesDir, full).split(path.sep).join('/');
        const ext = path.extname(entry.name).slice(1).toLowerCase();
        const stat = fs.statSync(full);
        const base = { path: rel, size: stat.size, modified: stat.mtime.toISOString() };

        if (TEXT_EXTS.has(ext)) {
          result.push({ ...base, content: fs.readFileSync(full, 'utf-8') });
        } else {
          result.push({
            ...base,
            base64: fs.readFileSync(full).toString('base64'),
            mime: MIME[ext] ?? 'application/octet-stream',
          });
        }
      }
    };
    walk(filesDir);
    return result;
  }

  public deleteTarget(targetId: string): void {
    fs.rmSync(getTargetDir(targetId), { recursive: true, force: true });
  }
}

export const targetService = new TargetService();