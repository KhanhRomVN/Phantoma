import { createAgentRegistry } from '../../Code/agent/create-agent-registry';
import type { Workflow } from '../../Code/agent/agent.registry';

const workflowModules = import.meta.glob<Workflow>('./prompts/{standard,delegation}/index.ts', {
  eager: true,
  import: 'default',
});

export const { WORKFLOWS, AGENT_REGISTRY, buildAgentPrompt } = createAgentRegistry(workflowModules);
