import { lazy } from 'react';
import { LayoutGrid } from 'lucide-react';
import type { ModuleManifest } from '@renderer/types/module';

export default {
  order: 40,
  id: 'kitsu',
  title: 'Kitsu',
  description: 'Manga translation pipeline',
  icon: LayoutGrid,
  Component: lazy(() => import('./Kitsu')),
  color: 'text-orange-400',
  showInQuickNav: true,
  showInActivityBar: true,
} satisfies ModuleManifest;
