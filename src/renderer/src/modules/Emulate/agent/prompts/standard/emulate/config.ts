import { ZenModuleCapabilities } from '@renderer/widgets/Zen/features/chat/types/agent/zen_module.types';

/**
 * Capabilities for the Emulate system prompt.
 * Emulate agent controls mobile/web app emulation and traffic inspection.
 * Supports prompt-length (short/medium/long) and tool-format (xml/json).
 */
export const CAPABILITIES: ZenModuleCapabilities = {
  promptLength: true,
  styleCode: false,
  skill: false,
  toolFormats: ['xml', 'json'],
};
