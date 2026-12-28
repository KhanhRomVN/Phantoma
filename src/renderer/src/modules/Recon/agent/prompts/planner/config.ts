import { ZenModuleCapabilities } from '@renderer/widgets/Zen/features/chat/types/agent/zen_module.types';

/**
 * Capabilities for the Recon OSINT Planner workflow agent.
 * Plans collection; has read-only file tools only.
 */
export const CAPABILITIES: ZenModuleCapabilities = {
  promptLength: true,
  styleCode: false,
  skill: false,
  toolFormats: ['xml', 'json'],
  multiAgent: true,
};
