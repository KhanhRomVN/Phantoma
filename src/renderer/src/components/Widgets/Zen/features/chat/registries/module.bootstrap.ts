import {
  registerZenModule,
  getModuleTagRegistries,
  getModuleTagRegistriesByModule,
} from './module.registry';
import { injectModuleRegistries } from './tag.registry';
import { codeModule } from '@renderer/modules/Code/code.module';
import { emulateModule } from '@renderer/modules/Emulate/emulate.module';
import { reconModule } from '@renderer/modules/Recon/recon.module';
import { profileModule } from '@renderer/modules/Profile/ProfileModule';

[codeModule, emulateModule, reconModule, profileModule].forEach(registerZenModule);
injectModuleRegistries(getModuleTagRegistries(), getModuleTagRegistriesByModule());
