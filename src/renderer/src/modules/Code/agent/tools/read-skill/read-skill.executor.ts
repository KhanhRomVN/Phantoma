/**
 * ------------------------------------------------------------------
 * Read Skill Executor
 * ------------------------------------------------------------------
 * Thực thi tool read_skill: đọc chi tiết một skill theo skill_id qua
 * skill IPC và định dạng kết quả cho agent.
 *
 * Main functions:
 * - executeReadSkill() : Đọc skill và trả về tên, mô tả, nội dung
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
// ── Components ──
import { invokeSkillIpc } from '@renderer/widgets/Zen/features/marketplace/services/skill-ipc.bridge';

// ─── Types ───────────────────────────────────────────────────────────────────
interface SkillDetail {
  name: string;
  description: string;
  author?: string;
  views?: number;
  installs?: number;
  content?: string;
}

// ─── Functions ───────────────────────────────────────────────────────────────
export async function executeReadSkill(params: {
  skill_id: string;
  _validationError?: string;
}): Promise<string | null> {
  const skillId = params.skill_id || '';

  if (params._validationError) {
    return `[read_skill for '${skillId}'] Result: Error - ${params._validationError}`;
  }

  let detail: SkillDetail;
  try {
    const data = await invokeSkillIpc<SkillDetail>('skill:read', { skill_id: skillId });
    if (!data) throw new Error('Unknown error');
    detail = data;
  } catch (err: any) {
    return `[read_skill for '${skillId}'] Result: Error - ${err?.message || String(err)}`;
  }

  const output = [
    `Name: ${detail.name}`,
    `Description: ${detail.description}`,
    `Author: ${detail.author || 'unknown'}`,
    `Views: ${detail.views ?? 0}`,
    `Installs: ${detail.installs ?? 0}`,
    '',
    detail.content || '',
  ].join('\n');

  return `[read_skill for '${skillId}'] Result:\n${output}`;
}