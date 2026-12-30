import { createElement, lazy } from 'react';
import { Smartphone } from 'lucide-react';
import type { ModuleManifest } from '@renderer/types/module';
import { EmulateSplash } from './app/splash/emulate-splash';

export default {
  order: 20,
  skeleton: createElement(EmulateSplash, { loaded: false, onDone: () => {} }),
  id: 'emulate',
  title: 'Emulate',
  description: 'HTTP traffic interception and analysis',
  icon: Smartphone,
  Component: lazy(() => import('./Emulate')),
  color: 'text-emerald-400',
  showInQuickNav: true,
  showInActivityBar: true,
} satisfies ModuleManifest;
