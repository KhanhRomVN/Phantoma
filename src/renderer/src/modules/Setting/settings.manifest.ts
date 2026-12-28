import { lazy } from 'react';
import { Settings } from 'lucide-react';
import type { ModuleManifest } from '@renderer/types/module';

export default {
  order: 100,
  id: 'settings',
  title: 'Settings',
  description: 'Application settings and preferences',
  icon: Settings,
  Component: lazy(() => import('.')),
  color: 'text-gray-400',
  showInQuickNav: true,
  showInActivityBar: true,
} satisfies ModuleManifest;
