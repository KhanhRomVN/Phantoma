import fs from 'fs';
import os from 'os';
import path from 'path';
import JSZip from 'jszip';
import { logger } from '../utils/logger';

const MCP_DIRECTORY_BASE = 'https://mcp.directory';
const SKILL_DOWNLOAD_URL = `${MCP_DIRECTORY_BASE}/api/skills/download`;
const SKILL_ENTRY_FILE = 'SKILL.md';
const DOWNLOAD_TIMEOUT_MS = 60000;
const PHANTOMA_DIR = path.join(os.homedir(), '.phantoma');
const SKILLS_DIR = path.join(PHANTOMA_DIR, 'skills');
const WORKSPACE_STATE_FILE = path.join(SKILLS_DIR, 'groups.json');
const LEGACY_WORKSPACE_STATE_FILE = path.join(PHANTOMA_DIR, 'skill-workspace-state.json');

export interface SkillDetail {
  id: string;
  name: string;
  description: string;
  author?: string;
  views?: number;
  installs?: number;
  content?: string;
}

export interface InstalledSkill {
  slug: string;
  name: string;
  author?: string;
  description: string;
  content?: string;
  sourceUrl?: string;
  category?: string;
  views?: number;
  installs?: number;
}

export interface SkillWorkspaceState {
  groups: Array<{
    name: string;
    slugs: string[];
    icon?: string;
    color?: string;
    description?: string;
  }>;
}

class SkillStorage {
  async fetchSkillDetail(skillId: string): Promise<SkillDetail> {
    if (!skillId) throw new Error('skill_id is required');

    const res = await fetch(`${MCP_DIRECTORY_BASE}/api/skills/${encodeURIComponent(skillId)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status} when fetching skill '${skillId}'`);
    const json: any = await res.json();
    const data = json?.data ?? json;

    return {
      id: data.id ?? skillId,
      name: data.name ?? skillId,
      description: data.description ?? '',
      author: data.author,
      views: data.views,
      installs: data.installs,
      content: data.content ?? data.body ?? '',
    };
  }

  private ensureSkillsDir(): void {
    fs.mkdirSync(SKILLS_DIR, { recursive: true });
  }

  listInstalledSkills(): InstalledSkill[] {
    this.ensureSkillsDir();
    const skills: InstalledSkill[] = [];

    for (const entry of fs.readdirSync(SKILLS_DIR, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const slug = entry.name;
      const dirPath = path.join(SKILLS_DIR, slug);
      const metaFile = [`${slug}.json`, 'metadata.json', 'skill.json']
        .map((name) => path.join(dirPath, name))
        .find((p) => fs.existsSync(p));

      let meta: any = {};
      if (metaFile) {
        try {
          meta = JSON.parse(fs.readFileSync(metaFile, 'utf-8'));
        } catch (error) {
          logger.warn(`[SkillStorage] Invalid metadata, using folder name: ${slug}`, error);
        }
      }

      skills.push({
        slug,
        name: meta.name || slug,
        author: meta.author,
        description: meta.description || '',
        content: this.readSkillContent(slug) ?? undefined,
        sourceUrl: meta.sourceUrl,
        category: meta.category,
        views: meta.views,
        installs: meta.installs,
      });
    }

    return skills;
  }

  readSkillContent(slug: string): string | null {
    try {
      return fs.readFileSync(path.join(this.getSkillDir(slug), SKILL_ENTRY_FILE), 'utf-8');
    } catch {
      return null;
    }
  }

  private toSafeName(slug: string): string {
    const safe = slug.replace(/[^a-zA-Z0-9._-]/g, '_');
    return /^\.*$/.test(safe) ? '_' : safe;
  }

  getSkillDir(slug: string): string {
    return path.join(SKILLS_DIR, this.toSafeName(slug));
  }

  private async extractZip(buffer: Buffer, targetDir: string): Promise<void> {
    const zip = await JSZip.loadAsync(buffer);
    const files = Object.values(zip.files).filter(
      (f) => !f.dir && !f.name.startsWith('__MACOSX/'),
    );
    const entry = files
      .filter((f) => path.posix.basename(f.name).toLowerCase() === SKILL_ENTRY_FILE.toLowerCase())
      .sort((a, b) => a.name.split('/').length - b.name.split('/').length)[0];
    if (!entry) throw new Error(`Skill archive does not contain ${SKILL_ENTRY_FILE}`);

    const prefix = entry.name.slice(0, entry.name.length - path.posix.basename(entry.name).length);
    const root = path.resolve(targetDir);

    for (const f of files) {
      if (!f.name.startsWith(prefix)) continue;
      const dest = path.resolve(root, f.name.slice(prefix.length));
      if (!dest.startsWith(root + path.sep)) continue;
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, await f.async('nodebuffer'));
    }
  }

  async installSkill(skill: Record<string, any>): Promise<void> {
    if (!skill?.slug) throw new Error('installSkill requires a skill with slug');
    if (skill.id === undefined || skill.id === null) {
      throw new Error('installSkill requires a skill with id');
    }
    this.ensureSkillsDir();

    const res = await fetch(`${SKILL_DOWNLOAD_URL}/${encodeURIComponent(String(skill.id))}`, {
      redirect: 'follow',
      signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
    const buffer = Buffer.from(await res.arrayBuffer());

    const finalDir = this.getSkillDir(skill.slug);
    const tmpDir = `${finalDir}.tmp-${Date.now()}`;
    try {
      fs.mkdirSync(tmpDir, { recursive: true });
      await this.extractZip(buffer, tmpDir);
      fs.writeFileSync(
        path.join(tmpDir, `${this.toSafeName(skill.slug)}.json`),
        JSON.stringify(skill, null, 2),
        'utf-8',
      );
      fs.rmSync(finalDir, { recursive: true, force: true });
      fs.renameSync(tmpDir, finalDir);
    } catch (error) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      throw error;
    }
  }

  uninstallSkill(slug: string): void {
    fs.rmSync(this.getSkillDir(slug), { recursive: true, force: true });
  }

  loadWorkspaceState(): SkillWorkspaceState {
    const file = fs.existsSync(WORKSPACE_STATE_FILE)
      ? WORKSPACE_STATE_FILE
      : LEGACY_WORKSPACE_STATE_FILE;
    if (!fs.existsSync(file)) return { groups: [] };
    try {
      const data = JSON.parse(fs.readFileSync(file, 'utf-8'));
      return { groups: Array.isArray(data.groups) ? data.groups : [] };
    } catch (error) {
      logger.warn('[SkillStorage] Invalid workspace state, using empty groups:', error);
      return { groups: [] };
    }
  }

  saveWorkspaceState(state: SkillWorkspaceState): void {
    this.ensureSkillsDir();
    fs.writeFileSync(
      WORKSPACE_STATE_FILE,
      JSON.stringify({ groups: state.groups }, null, 2),
      'utf-8',
    );
  }
}

export const skillStorage = new SkillStorage();