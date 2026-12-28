import { lazy } from 'react';
import { Smartphone } from 'lucide-react';
import type { ModuleManifest } from '@renderer/types/module';

export default {
  order: 70,
  id: 'fleet',
  title: 'Fleet',
  description: 'Manage mobile, desktop and VPS remotely',
  icon: Smartphone,
  Component: lazy(() => import('.')),
  color: 'text-orange-400',
  showInQuickNav: true,
  showInActivityBar: true,
} satisfies ModuleManifest;
