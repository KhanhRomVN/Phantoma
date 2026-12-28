import { lazy } from 'react';
import { User } from 'lucide-react';
import type { ModuleManifest } from '@renderer/types/module';

export default {
  order: 50,
  id: 'profile',
  title: 'Profile',
  description: 'Manage accounts and credentials',
  icon: User,
  Component: lazy(() => import('./Profile')),
  color: 'text-purple-400',
  showInQuickNav: true,
  showInActivityBar: true,
} satisfies ModuleManifest;
