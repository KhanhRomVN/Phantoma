import type { AgentDescriptor, Workflow } from './agent.registry';

export const createAgentRegistry = (modules: Record<string, Workflow>) => {
  const workflows = Object.values(modules).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  const agents: Record<string, AgentDescriptor> = Object.assign(
    {},
    ...workflows.map((workflow) => workflow.agents),
  );
  return {
    WORKFLOWS: Object.fromEntries(workflows.map((workflow) => [workflow.id, workflow])),
    AGENT_REGISTRY: agents,
    buildAgentPrompt: (id: string, config: any): string => agents[id].buildPrompt(config),
  };
};
