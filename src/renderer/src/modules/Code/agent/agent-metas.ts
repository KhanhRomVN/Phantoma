export interface AgentMeta {
  id: string;
  name?: string;
  tools?: readonly string[];
  isOrchestrator?: boolean;
}

// Metadata only: importing prompts here would create a cycle with TOOL_REGISTRY
const metaModules = import.meta.glob<AgentMeta[]>('./prompts/*/metas.ts', {
  eager: true,
  import: 'default',
});
const metaGroups = Object.values(metaModules);

export const AGENT_METAS: AgentMeta[] = metaGroups.flat();

export const SUB_AGENT_IDS: string[] = AGENT_METAS.filter(
  (meta) => !meta.isOrchestrator,
).map((meta) => meta.id);

// The orchestrator of the first multi-agent workflow
export const ORCHESTRATOR_META = metaGroups
  .find((metas) => metas.length > 1)!
  .find((meta) => meta.isOrchestrator)!;
