import { createElement, lazy } from 'react';
import { LayoutGrid } from 'lucide-react';
import type { ModuleManifest } from '@renderer/types/module';
import { KitsuSplash } from './app/splash/KitsuSplash';

export default {
  order: 40,
  skeleton: createElement(KitsuSplash, { loaded: false, onDone: () => {} }),
  id: 'kitsu',
  title: 'Kitsu',
  description: 'Manga translation pipeline',
  icon: LayoutGrid,
  Component: lazy(() => import('./Kitsu')),
  color: 'text-orange-400',
  showInQuickNav: true,
  showInActivityBar: true,
} satisfies ModuleManifest;
