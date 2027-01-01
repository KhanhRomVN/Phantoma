/**
 * ------------------------------------------------------------------
 * Kitsu Module Definition
 * ------------------------------------------------------------------
 * Đăng ký Kitsu module vào Zen. Module hiện chưa có agent tools,
 * chỉ cung cấp services cho các agent của module khác.
 *
 * Main constants:
 * - kitsuModule : ZenModule chứa id và services
 * ------------------------------------------------------------------
 */

// ─── Imports ────
import type { ZenModule } from '@renderer/widgets/Zen/features/chat/types/agent/zen_module.types';
import { kitsuApi } from '@renderer/api/kitsu.api';

// ─── Constants ────
export const kitsuModule: ZenModule = {
  id: 'kitsu',
  executors: {},
  services: {
    listProjects: () => kitsuApi.projects.list(),
  },
};

export default kitsuModule;
