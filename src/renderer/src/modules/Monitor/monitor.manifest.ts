import { lazy } from 'react';
import { Activity } from 'lucide-react';
import type { ModuleManifest } from '@renderer/types/module';

export default {
  order: 90,
  id: 'monitor',
  title: 'Monitor',
  description: 'Social monitoring, alerts, audit and reports',
  icon: Activity,
  Component: lazy(() => import('./Monitor')),
  color: 'text-rose-400',
  showInQuickNav: true,
  showInActivityBar: true,
} satisfies ModuleManifest;
