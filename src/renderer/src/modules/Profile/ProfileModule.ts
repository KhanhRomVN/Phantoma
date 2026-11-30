import type { ZenModule } from '@renderer/components/Widgets/Zen/features/chat/types/zen_module.types';
import { profileApi } from './shared/api/profile.api';

export const profileModule: ZenModule = {
  id: 'profile',
  executors: {},
  services: {
    listSources: () => profileApi.sources.list(),
    listProfiles: () => profileApi.profiles.list({ full: false }),
  },
};