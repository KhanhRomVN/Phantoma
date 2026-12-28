import { lazy } from 'react';
import { Code as CodeIcon } from 'lucide-react';
import type { ModuleManifest } from '@renderer/types/module';

export default {
  order: 30,
  id: 'code',
  title: 'Code',
  description: 'AI-powered development environment',
  icon: CodeIcon,
  Component: lazy(() => import('./Code')),
  color: 'text-blue-400',
  showInQuickNav: true,
  showInActivityBar: true,
} satisfies ModuleManifest;
