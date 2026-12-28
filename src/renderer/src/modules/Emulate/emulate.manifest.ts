import { lazy } from 'react';
import { Smartphone } from 'lucide-react';
import type { ModuleManifest } from '@renderer/types/module';

export default {
  order: 20,
  id: 'emulate',
  title: 'Emulate',
  description: 'HTTP traffic interception and analysis',
  icon: Smartphone,
  Component: lazy(() => import('./Emulate')),
  color: 'text-emerald-400',
  showInQuickNav: true,
  showInActivityBar: true,
} satisfies ModuleManifest;
