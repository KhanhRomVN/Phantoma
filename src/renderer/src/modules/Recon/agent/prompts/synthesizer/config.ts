import { ZenModuleCapabilities } from '@renderer/widgets/Zen/features/chat/types/agent/zen_module.types';

/**
 * Capabilities for the Recon Synthesizer workflow agent.
 * Writes .recon files; has full workspace file tools.
 */
export const CAPABILITIES: ZenModuleCapabilities = {
  promptLength: true,
  styleCode: false,
  skill: false,
  toolFormats: ['xml', 'json'],
  multiAgent: true,
};
