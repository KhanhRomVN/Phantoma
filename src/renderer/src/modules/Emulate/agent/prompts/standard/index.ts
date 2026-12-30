import { User } from 'lucide-react';
import { buildPromptForMode } from './emulate';

export default {
  id: 'standard',
  name: 'Standard',
  shortDesc: 'One agent handles the whole task',
  color: '#4fc1ff',
  icon: User,
  entryAgentId: 'emulate',
  agents: {
    emulate: {
      id: 'emulate',
      name: 'Emulate',
      isOrchestrator: true,
      color: '#4fc1ff',
      buildPrompt: buildPromptForMode,
    },
  },
};
