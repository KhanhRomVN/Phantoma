import { createElement } from 'react';
import type { ModuleDefinition, ModuleId, ModuleManifest } from '@renderer/types/module';

export type { ModuleDefinition, ModuleId } from '@renderer/types/module';

const manifests = import.meta.glob<ModuleManifest>('./*/*.manifest.ts', {
  eager: true,
  import: 'default',
});

export const MODULE_DEFINITIONS: ModuleDefinition[] = Object.values(manifests)
  .sort((a, b) => a.order - b.order)
  .map(({ order: _order, Component, ...definition }) => ({
    ...definition,
    component: createElement(Component),
  }));

// Helper functions
export const getModuleById = (id: ModuleId): ModuleDefinition | undefined =>
  MODULE_DEFINITIONS.find((m) => m.id === id);

export const getModulesForQuickNav = (): ModuleDefinition[] =>
  MODULE_DEFINITIONS.filter((m) => m.showInQuickNav);

export const getModulesForActivityBar = (): ModuleDefinition[] =>
  MODULE_DEFINITIONS.filter((m) => m.showInActivityBar);

export const getAllModuleIds = (): ModuleId[] => MODULE_DEFINITIONS.map((m) => m.id);

export const getDefaultModuleId = (): ModuleId => MODULE_DEFINITIONS[0].id;
