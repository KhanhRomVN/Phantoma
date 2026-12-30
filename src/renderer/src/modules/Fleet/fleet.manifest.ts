import { createElement, lazy } from 'react';
import { Smartphone } from 'lucide-react';
import type { ModuleManifest } from '@renderer/types/module';
import { FleetSplash } from './components/splash/fleet-splash';

export default {
  order: 70,
  skeleton: createElement(FleetSplash, { loaded: false, onDone: () => {} }),
  id: 'fleet',
  title: 'Fleet',
  description: 'Manage mobile, desktop and VPS remotely',
  icon: Smartphone,
  Component: lazy(() => import('.')),
  color: 'text-orange-400',
  showInQuickNav: true,
  showInActivityBar: true,
} satisfies ModuleManifest;
