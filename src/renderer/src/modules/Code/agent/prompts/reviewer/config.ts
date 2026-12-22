import { ZenModuleCapabilities } from '@renderer/modules/Code/shared/zen/zen-bridge';

/**
 * Capabilities for the Reviewer workflow agent.
 * No promptLength, no styleCode; supports skill; no features.
 */
export const CAPABILITIES: ZenModuleCapabilities = {
  promptLength: false,
  styleCode: false,
  skill: true,
  toolFormats: ['xml', 'json'],
  features: undefined,
};
