import { createElement, lazy } from 'react';
import { Activity } from 'lucide-react';
import type { ModuleManifest } from '@renderer/types/module';
import { MonitorSplash } from './components/splash/monitor-splash';

export default {
  order: 90,
  skeleton: createElement(MonitorSplash, { loaded: false, onDone: () => {} }),
  id: 'monitor',
  title: 'Monitor',
  description: 'Social monitoring, alerts, audit and reports',
  icon: Activity,
  Component: lazy(() => import('./Monitor')),
  color: 'text-rose-400',
  showInQuickNav: true,
  showInActivityBar: true,
} satisfies ModuleManifest;
