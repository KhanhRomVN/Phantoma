import { createElement, lazy } from 'react';
import { Code as CodeIcon } from 'lucide-react';
import type { ModuleManifest } from '@renderer/types/module';
import { CodeSplash } from './app/splash/code-splash';

export default {
  order: 30,
  skeleton: createElement(CodeSplash, { loaded: false, onDone: () => {} }),
  id: 'code',
  title: 'Code',
  description: 'AI-powered development environment',
  icon: CodeIcon,
  Component: lazy(() => import('./Code')),
  color: 'text-blue-400',
  showInQuickNav: true,
  showInActivityBar: true,
} satisfies ModuleManifest;
