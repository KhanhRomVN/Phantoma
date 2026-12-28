import { lazy } from 'react';
import { MessageSquare } from 'lucide-react';
import type { ModuleManifest } from '@renderer/types/module';

export default {
  order: 80,
  id: 'chat',
  title: 'Chat',
  description: 'Unified multi-platform messaging hub',
  icon: MessageSquare,
  Component: lazy(() => import('./Chat')),
  color: 'text-cyan-400',
  showInQuickNav: true,
  showInActivityBar: true,
} satisfies ModuleManifest;
