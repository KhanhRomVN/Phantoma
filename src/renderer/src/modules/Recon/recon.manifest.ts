import { lazy } from 'react';
import { Radio } from 'lucide-react';
import type { ModuleManifest } from '@renderer/types/module';

export default {
  order: 10,
  id: 'recon',
  title: 'Recon',
  description: 'Web reconnaissance and browser automation',
  icon: Radio,
  Component: lazy(() => import('.')),
  color: 'text-primary',
  showInQuickNav: true,
  showInActivityBar: true,
} satisfies ModuleManifest;
