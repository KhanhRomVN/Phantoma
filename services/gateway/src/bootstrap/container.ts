/**
 * ------------------------------------------------------------------
 * DI Container
 * ------------------------------------------------------------------
 * Nơi duy nhất khởi tạo và nối dependency cho toàn bộ service.
 * Controller/route nhận `AppContainer` thay vì import singleton trực tiếp.
 * ------------------------------------------------------------------
 */

import { config } from '../config';
import { PreferencesStore } from '../startup/preferences.store';


import { PortService } from '../services/system/port.service';

import { SystemProbeService } from '../services/system/system-probe.service';



export interface AppContainer {
  preferences: PreferencesStore;
  ports: PortService;
}

export function createContainer(): AppContainer {
  return {
    preferences: new PreferencesStore(config.paths.preferencesFile),
    ports: new PortService(new SystemProbeService(config.system)),
  };
}
