import type { ZenModule } from '@renderer/widgets/Zen/features/chat/types/agent/zen_module.types';
import { profileApi } from '@renderer/modules/Profile/shared/profile.api';

export const profileModule: ZenModule = {
  id: 'profile',
  executors: {},
  services: {
    listSources: () => profileApi.sources.list(),
    listProfiles: () => profileApi.profiles.list({ full: false }),
  },
};

export default profileModule;
