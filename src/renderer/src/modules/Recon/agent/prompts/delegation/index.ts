import { Users } from 'lucide-react';
import { buildOrchestratorPrompt } from './orchestrator';
import { buildPlannerPrompt } from './planner';
import { buildWebCollectorPrompt } from './web-collector';
import { buildLocalOperatorPrompt } from './local-operator';
import { buildVerifierPrompt } from './verifier';
import { buildSynthesizerPrompt } from './synthesizer';

// ─── Shared ──────────────────────────────────────────────────────────────
export { RECON_FORMAT_GUIDE } from './recon-format';
export type {
  ToolFormat,
  SystemPromptMode,
  PromptLengthMode,
  SystemInfo,
  WorkflowAgentPromptConfig,
} from './types';
export { joinSections } from './types';
export { buildSubAgentMessaging } from './messaging';
export type { SubAgentKind } from './messaging';

// ─── Multi-agent workflow prompts ─────────────────────────────────────────
export { buildOrchestratorPrompt } from './orchestrator';
export { buildPlannerPrompt } from './planner';
export { buildWebCollectorPrompt } from './web-collector';
export { buildLocalOperatorPrompt } from './local-operator';
export { buildVerifierPrompt } from './verifier';
export { buildSynthesizerPrompt } from './synthesizer';

export default {
  id: 'delegation',
  name: 'Delegation',
  shortDesc: 'Orchestrator coordinates specialized agents',
  color: '#c084fc',
  icon: Users,
  entryAgentId: 'orchestrator',
  agents: {
    orchestrator: {
      id: 'orchestrator',
      name: 'Orchestrator',
      color: '#c084fc',
      isOrchestrator: true,
      buildPrompt: buildOrchestratorPrompt,
    },
    recon_planner: {
      id: 'recon_planner',
      name: 'Planner',
      color: '#c084fc',
      buildPrompt: buildPlannerPrompt,
    },
    recon_web: {
      id: 'recon_web',
      name: 'Web Collector',
      color: '#c084fc',
      buildPrompt: buildWebCollectorPrompt,
    },
    recon_local: {
      id: 'recon_local',
      name: 'Local Operator',
      color: '#c084fc',
      buildPrompt: buildLocalOperatorPrompt,
    },
    recon_verifier: {
      id: 'recon_verifier',
      name: 'Verifier',
      color: '#c084fc',
      buildPrompt: buildVerifierPrompt,
    },
    recon_synthesizer: {
      id: 'recon_synthesizer',
      name: 'Synthesizer',
      color: '#c084fc',
      buildPrompt: buildSynthesizerPrompt,
    },
  },
};
