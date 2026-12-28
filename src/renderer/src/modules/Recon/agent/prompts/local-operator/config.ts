import { ZenModuleCapabilities } from '@renderer/widgets/Zen/features/chat/types/agent/zen_module.types';

/**
 * Capabilities for the Recon Local Operator workflow agent.
 * Runs terminal commands and script files; NO browser.
 */
export const CAPABILITIES: ZenModuleCapabilities = {
  promptLength: true,
  styleCode: false,
  skill: false,
  toolFormats: ['xml', 'json'],
  multiAgent: true,
};
