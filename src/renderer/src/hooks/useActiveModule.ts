/**
 * ------------------------------------------------------------------
 * useActiveModule
 * ------------------------------------------------------------------
 * Store và hook quản lý module đang mở trong cửa sổ hiện tại.
 *
 * Main features:
 * - Lấy module ban đầu từ URL hash (module=...)
 * - Đọc và đổi activeModule
 * ------------------------------------------------------------------
 */

import { create } from 'zustand';
import { PhantomModule } from '../types/phantom-module';

interface ActiveModuleState {
  activeModule: PhantomModule;
  setActiveModule: (module: PhantomModule) => void;
}

const LAST_MODULE_KEY = 'phantoma:last-module';
const hashModule = window.location.hash.match(/module=(\w+)/)?.[1] as PhantomModule | undefined;

const getInitialModule = (): PhantomModule =>
  hashModule ?? (localStorage.getItem(LAST_MODULE_KEY) as PhantomModule | null) ?? 'monitor';

export const useActiveModuleStore = create<ActiveModuleState>()((set) => ({
  activeModule: getInitialModule(),
  setActiveModule: (module) => {
    // Cửa sổ mở bằng #module= (vd: settings) không ghi đè module đã lưu
    if (!hashModule) localStorage.setItem(LAST_MODULE_KEY, module);
    set({ activeModule: module });
  },
}));

export function useActiveModule(initial: PhantomModule = 'recon') {
  const activeModule = useActiveModuleStore((s) => s.activeModule);
  const setActiveModule = useActiveModuleStore((s) => s.setActiveModule);
  void initial;
  return { activeModule, setActiveModule };
}
