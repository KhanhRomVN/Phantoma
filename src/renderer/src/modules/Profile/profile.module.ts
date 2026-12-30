/**
 * ------------------------------------------------------------------
 * Profile Module Definition
 * ------------------------------------------------------------------
 * Đăng ký Profile module vào Zen: tool registry, executor, parser,
 * renderer, system prompt của từng agent và services.
 *
 * Main constants:
 * - profileModule : ZenModule chứa id và services
 * ------------------------------------------------------------------
 */

import type { ZenModule } from '@renderer/widgets/Zen/features/chat/types/agent/zen_module.types';
import { profileApi } from '@renderer/modules/Profile/profile.api';

export const profileModule: ZenModule = {
  id: 'profile',
  executors: {},
  services: {
    listSources: () => profileApi.sources.list(),
    listProfiles: () => profileApi.profiles.list({ full: false }),
  },
};

export default profileModule;
