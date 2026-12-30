import { ZenModuleCapabilities } from '@renderer/widgets/Zen/features/chat/types/agent/zen_module.types';

/**
 * Capabilities for the Recon Web Collector workflow agent.
 * Controls the browser; no terminal, no .recon writing.
 */
export const CAPABILITIES: ZenModuleCapabilities = {
  promptLength: true,
  styleCode: false,
  skill: false,
  toolFormats: ['xml', 'json'],
  multiAgent: true,
};
