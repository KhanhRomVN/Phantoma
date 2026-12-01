import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import type { Dirent } from 'fs';
import { AppError } from '../../application/errors/app.error';
import type {
  CreateDesignInput,
  DesignFileInfo,
  DesignMeta,
  DesignStoragePort,
  UpdateDesignInput,
} from '../../application/ports/design/design-storage.port';
import { createLogger } from '../../utils/logger.util';

const logger = createLogger('DesignStorage');

const PROJECT_FILE = 'project.json';
const META_FILE = 'meta.json';
const DESIGN_ID_PATTERN = /^design_[A-Za-z0-9_]+$/;
const FLAT_FILE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*\.tsx?$/;
const SOURCE_PATTERN = /\.(tsx?|jsx?)$/;

function resolveInside(baseDir: string, relPath: string): string {
  const base = path.resolve(baseDir);
  const target = path.resolve(base, relPath);
  if (target !== base && !target.startsWith(base + path.sep)) {
    throw new AppError('Invalid path', 400);
  }
  return target;
}

function assertDesignId(designId: unknown): string {
  if (typeof designId !== 'string' || !DESIGN_ID_PATTERN.test(designId)) {
    throw new AppError('Invalid design id', 400);
  }
  return designId;
}

async function exists(target: string): Promise<boolean> {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

async function readJson(filePath: string): Promise<any | null> {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf-8'));
  } catch {
    return null;
  }
}

async function writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
  const tmpPath = `${filePath}.tmp`;
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  await fs.rename(tmpPath, filePath);
}

async function readMeta(designDir: string): Promise<DesignMeta | null> {
  let raw: string;
  try {
    raw = await fs.readFile(path.join(designDir, META_FILE), 'utf-8');
  } catch {
    return null;
  }
  try {
    const parsed = JSON.parse(raw);
    return {
      ...parsed,
      description: parsed.description ?? '',
      nodes: parsed.nodes ?? [],
      edges: parsed.edges ?? [],
    } as DesignMeta;
  } catch {
    logger.warn(`Corrupt meta.json: ${designDir}`);
    return null;
  }
}

export class DesignFileStorageAdapter implements DesignStoragePort {
  private readonly projectIds = new Map<string, Promise<string>>();

  constructor(private readonly dataDir: string) {}

  // ASSUMED: thư mục project = ~/.phantoma/code/{uuid}/project.json (cùng quy ước ProjectStorage của Main) — upgrade path: tra cứu bằng project DB khi hai hệ ID được thống nhất
  private projectId(projectPath: string): Promise<string> {
    const resolved = path.resolve(projectPath);
    let pending = this.projectIds.get(resolved);
    if (!pending) {
      pending = this.lookupProjectId(resolved);
      this.projectIds.set(resolved, pending);
      pending.catch(() => this.projectIds.delete(resolved));
    }
    return pending;
  }

  private async lookupProjectId(resolved: string): Promise<string> {
    let entries: Dirent[] = [];
    try {
      entries = await fs.readdir(this.dataDir, { withFileTypes: true });
    } catch {
      entries = [];
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const data = await readJson(path.join(this.dataDir, entry.name, PROJECT_FILE));
      if (typeof data?.path === 'string' && path.resolve(data.path) === resolved) return entry.name;
    }
    const id = randomUUID();
    await writeJsonAtomic(path.join(this.dataDir, id, PROJECT_FILE), { id, path: resolved });
    return id;
  }

  private async designsDir(projectPath: string): Promise<string> {
    return path.join(this.dataDir, await this.projectId(projectPath), 'designs');
  }

  private async designDir(projectPath: string, designId: string): Promise<string> {
    return path.join(await this.designsDir(projectPath), assertDesignId(designId));
  }

  private async flatFilePath(projectPath: string, designId: string, fileName: string): Promise<string> {
    if (!FLAT_FILE_PATTERN.test(fileName)) {
      throw new AppError(`Invalid file name "${fileName}" (flat folder, .ts/.tsx only)`, 400);
    }
    return resolveInside(await this.designDir(projectPath, designId), fileName);
  }

  async list(projectPath: string): Promise<DesignMeta[]> {
    const dir = await this.designsDir(projectPath);
    let entries: Dirent[];
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return [];
    }
    const result: DesignMeta[] = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const meta = await readMeta(path.join(dir, entry.name));
      if (meta) result.push(meta);
    }
    return result.sort((a, b) => b.createdAt - a.createdAt);
  }

  async get(projectPath: string, designId: string): Promise<DesignMeta | undefined> {
    return (await readMeta(await this.designDir(projectPath, designId))) ?? undefined;
  }

  async create(projectPath: string, input: CreateDesignInput): Promise<DesignMeta> {
    const id = `design_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const dir = await this.designDir(projectPath, id);

    for (const [relPath, content] of Object.entries(input.files)) {
      const target = resolveInside(dir, relPath);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, String(content), 'utf-8');
    }

    const now = Date.now();
    const meta: DesignMeta = {
      id,
      name: input.name,
      description: input.description ?? '',
      nodes: input.nodes,
      edges: input.edges ?? [],
      createdAt: now,
      updatedAt: now,
    };
    await writeJsonAtomic(path.join(dir, META_FILE), meta);
    return meta;
  }

  async update(
    projectPath: string,
    designId: string,
    updates: UpdateDesignInput,
  ): Promise<DesignMeta | undefined> {
    const dir = await this.designDir(projectPath, designId);
    const existing = await readMeta(dir);
    if (!existing) return undefined;
    const updated: DesignMeta = { ...existing, ...updates, updatedAt: Date.now() };
    await writeJsonAtomic(path.join(dir, META_FILE), updated);
    return updated;
  }

  async remove(projectPath: string, designId: string): Promise<boolean> {
    const dir = await this.designDir(projectPath, designId);
    if (!(await exists(dir))) return false;
    await fs.rm(dir, { recursive: true, force: true });
    return true;
  }

  root(projectPath: string, designId: string): Promise<string> {
    return this.designDir(projectPath, designId);
  }

  async resolveFile(projectPath: string, designId: string, relPath: string): Promise<string> {
    return resolveInside(await this.designDir(projectPath, designId), relPath);
  }

  async listFiles(projectPath: string, designId: string): Promise<DesignFileInfo[]> {
    const dir = await this.designDir(projectPath, designId);
    let entries: Dirent[];
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return [];
    }
    const files: DesignFileInfo[] = [];
    for (const entry of entries) {
      if (!entry.isFile() || !/\.tsx?$/.test(entry.name)) continue;
      const content = await fs.readFile(path.join(dir, entry.name), 'utf-8');
      const lines = content.split('\n').length - (content.endsWith('\n') ? 1 : 0);
      files.push({ name: entry.name, lines });
    }
    return files.sort((a, b) => a.name.localeCompare(b.name));
  }

  async readFile(projectPath: string, designId: string, fileName: string): Promise<string> {
    return fs.readFile(await this.flatFilePath(projectPath, designId, fileName), 'utf-8');
  }

  async writeFile(
    projectPath: string,
    designId: string,
    fileName: string,
    content: string,
  ): Promise<{ created: boolean }> {
    const target = await this.flatFilePath(projectPath, designId, fileName);
    const created = !(await exists(target));
    await fs.writeFile(target, content, 'utf-8');
    return { created };
  }

  async readSources(projectPath: string, designId: string): Promise<string> {
    const chunks: string[] = [];
    const walk = async (dir: string): Promise<void> => {
      for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) await walk(full);
        else if (SOURCE_PATTERN.test(entry.name)) chunks.push(await fs.readFile(full, 'utf-8'));
      }
    };
    await walk(await this.designDir(projectPath, designId));
    return chunks.join('\n');
  }
}