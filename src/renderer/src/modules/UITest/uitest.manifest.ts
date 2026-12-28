import { lazy } from 'react';
import { LayoutGrid } from 'lucide-react';
import type { ModuleManifest } from '@renderer/types/module';

export default {
  order: 110,
  id: 'uitest',
  title: 'UI Test',
  description: 'Component testing and documentation',
  icon: LayoutGrid,
  Component: lazy(() => import('.')),
  color: 'text-pink-400',
  showInQuickNav: true,
  showInActivityBar: false, // Hidden from activity bar
} satisfies ModuleManifest;
