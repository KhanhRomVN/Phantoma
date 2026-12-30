import { createElement, lazy } from 'react';
import { Radio } from 'lucide-react';
import type { ModuleManifest } from '@renderer/types/module';
import { ReconSplash } from './app/splash/recon-splash';

export default {
  order: 10,
  skeleton: createElement(ReconSplash, { loaded: false, onDone: () => {} }),
  id: 'recon',
  title: 'Recon',
  description: 'Web reconnaissance and browser automation',
  icon: Radio,
  Component: lazy(() => import('./Recon')),
  color: 'text-primary',
  showInQuickNav: true,
  showInActivityBar: true,
} satisfies ModuleManifest;
