import {
  registerZenModule,
  getModuleTagRegistries,
  getModuleTagRegistriesByModule,
} from '@renderer/widgets/Zen/features/chat/registries/module.registry';
import { injectModuleRegistries } from '@renderer/widgets/Zen/features/chat/registries/tag.registry';
import type { ZenModule } from '@renderer/widgets/Zen/features/chat/types/agent/zen_module.types';

// Nạp vào Zen mọi module có file <Tên>/<tên>.module.ts (export default ZenModule)
const zenModules = import.meta.glob<ZenModule>('./*/*.module.ts', {
  eager: true,
  import: 'default',
});

Object.values(zenModules).forEach(registerZenModule);
injectModuleRegistries(getModuleTagRegistries(), getModuleTagRegistriesByModule());