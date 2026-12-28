import { lazy } from 'react';
import { Network } from 'lucide-react';
import type { ModuleManifest } from '@renderer/types/module';

export default {
  order: 60,
  id: 'proxy',
  title: 'Proxy',
  description: 'Manage proxies, health checks and assignments',
  icon: Network,
  Component: lazy(() => import('./Proxy')),
  color: 'text-teal-400',
  showInQuickNav: true,
  showInActivityBar: true,
} satisfies ModuleManifest;
