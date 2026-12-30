import fs from 'fs';
import { ipcMain, shell } from 'electron';
import { skillStorage } from '../../storage/SkillStorage';
import {
  fetchLeaderboard,
  fetchSkillDetailBySlug,
  searchSkills,
} from '../../services/skill-marketplace';
import { logger } from '../../utils/logger';
import { setupMcpHandlers } from './mcp.handlers';

function handle(channel: string, action: (payload: any) => unknown): void {
  ipcMain.handle(channel, async (_, payload) => {
    try {
      return { success: true, data: await action(payload ?? {}) };
    } catch (error: any) {
      logger.error(`[Skill] ${channel} failed:`, error);
      return { success: false, error: error.message };
    }
  });
}

async function openSkillFolder(slug: string): Promise<boolean> {
  const dir = skillStorage.getSkillDir(slug);
  if (!fs.existsSync(dir)) throw new Error(`Skill '${slug}' is not installed`);
  const error = await shell.openPath(dir);
  if (error) throw new Error(error);
  return true;
}

export function setupSkillHandlers(): void {
  setupMcpHandlers();
  handle('skill:read', (p) => skillStorage.fetchSkillDetail(p.skill_id));
  handle('skill:fetch-leaderboard', () => fetchLeaderboard());
  handle('skill:search', (p) =>
    searchSkills(String(p.query ?? ''), Number(p.limit) || undefined, Number(p.offset) || 0),
  );
  handle('skill:fetch-detail', (p) => fetchSkillDetailBySlug(p.slug));
  handle('skill:list-installed', () => skillStorage.listInstalledSkills());
  handle('skill:read-content', (p) => skillStorage.readSkillContent(p.slug));
  handle('skill:install', async (p) => {
    await skillStorage.installSkill(p.skill);
    return true;
  });
  handle('skill:uninstall', (p) => {
    skillStorage.uninstallSkill(p.slug);
    return true;
  });
  handle('skill:open-folder', (p) => openSkillFolder(p.slug));
  handle('skill:load-workspace-state', () => skillStorage.loadWorkspaceState());
  handle('skill:save-workspace-state', (p) => {
    skillStorage.saveWorkspaceState(p.state);
    return true;
  });
}