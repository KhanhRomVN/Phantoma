import { create } from 'zustand';

export type CodeLayoutId = 'default' | 'vscode' | 'zen' | 'review';

export const CODE_LAYOUTS: { id: CodeLayoutId; label: string; hint: string; enabled: boolean }[] = [
  { id: 'default', label: 'Grid', hint: 'Project workspaces, up to 2x2', enabled: true },
  { id: 'vscode', label: 'IDE', hint: 'Explorer, editor, terminal, Zen', enabled: true },
  { id: 'zen', label: 'Focus', hint: 'Sessions and a single prompt', enabled: true },
  { id: 'review', label: 'Board', hint: 'Coming soon', enabled: false },
];

const STORAGE_KEY = 'code:layout';

interface CodeLayoutState {
  layout: CodeLayoutId;
  setLayout: (layout: CodeLayoutId) => void;
}

export const useCodeLayoutStore = create<CodeLayoutState>()((set) => ({
  layout: CODE_LAYOUTS.find((l) => l.enabled && l.id === localStorage.getItem(STORAGE_KEY))?.id ?? 'default',
  setLayout: (layout) => {
    localStorage.setItem(STORAGE_KEY, layout);
    set({ layout });
  },
}));