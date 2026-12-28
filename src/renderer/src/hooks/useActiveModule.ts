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

const getInitialModule = (): PhantomModule => {
  const match = window.location.hash.match(/module=(\w+)/);
  return (match?.[1] as PhantomModule | undefined) ?? 'monitor';
};

export const useActiveModuleStore = create<ActiveModuleState>()((set) => ({
  activeModule: getInitialModule(),
  setActiveModule: (module) => set({ activeModule: module }),
}));

export function useActiveModule(initial: PhantomModule = 'recon') {
  const activeModule = useActiveModuleStore((s) => s.activeModule);
  const setActiveModule = useActiveModuleStore((s) => s.setActiveModule);
  void initial;
  return { activeModule, setActiveModule };
}
