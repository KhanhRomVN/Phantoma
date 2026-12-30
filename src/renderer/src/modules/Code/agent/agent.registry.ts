import type { LucideIcon } from 'lucide-react';
import { createAgentRegistry } from './create-agent-registry';

export interface AgentDescriptor {
  color: string;
  skipSkills?: boolean;
  isOrchestrator?: boolean;
  buildPrompt: (config: any) => string;
}

export interface Workflow {
  id: string;
  name: string;
  shortDesc: string;
  color: string;
  icon: LucideIcon;
  order?: number;
  entryAgentId: string;
  agents: Record<string, AgentDescriptor & { id: string; name: string }>;
}

const workflowModules = import.meta.glob<Workflow>('./prompts/{standard,delegation}/index.ts', {
  eager: true,
  import: 'default',
});

export const { WORKFLOWS, AGENT_REGISTRY, buildAgentPrompt } = createAgentRegistry(workflowModules);
