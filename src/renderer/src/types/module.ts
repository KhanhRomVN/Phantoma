import type { ComponentType, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

import type { PhantomModule } from './phantom-module';

export type ModuleId = PhantomModule;

export interface ModuleDefinition {
  id: ModuleId;
  title: string;
  description: string;
  icon: LucideIcon;
  logo?: string;
  component: ReactNode;
  /** Fallback shown while the lazy component loads */
  skeleton?: ReactNode;
  color?: string;
  /** Show in quick nav modal */
  showInQuickNav?: boolean;
  /** Show in activity bar */
  showInActivityBar?: boolean;
}

export type ModuleManifest = Omit<ModuleDefinition, 'component'> & {
  order: number;
  Component: ComponentType;
};
