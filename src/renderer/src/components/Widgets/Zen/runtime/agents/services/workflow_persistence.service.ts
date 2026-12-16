/**
 * ------------------------------------------------------------------
 * Workflow Persistence Service
 * ------------------------------------------------------------------
 * Serialization, hydration, versioning và migration cho workflow runtime.
 * Migrate legacy Code workflow store ('phantoma-agent-workflow') sang
 * new runtime format.
 *
 * Migration policy:
 * - Legacy WorkflowAgent → AgentInstance
 * - Legacy WorkflowAgentId string → AgentProfileRef
 * - Legacy configs/messages → new format
 * - Không persist inbox/activity/presence
 * ------------------------------------------------------------------
 */

import type { Workflow } from '../types/workflow.types';
import type { AgentInstance } from '../types/agent_instance.types';
import type { WorkflowMessage, ParticipantSnapshot } from '../types/workflow_message.types';
import type { AgentConfig } from '../stores/workflow.store';
import type { AgentProfileRef } from '../types/agent_profile.types';

/**
 * Schema version cho persistence.
 */
export const SCHEMA_VERSION = 1;

/**
 * Persisted state shape.
 */
export interface PersistedWorkflowState {
  schemaVersion: number;
  workflows: Array<[string, Workflow]>;
  agents: Array<[string, AgentInstance]>;
  configs: Array<[string, AgentConfig]>;
  messages: Array<[string, WorkflowMessage[]]>;
}

/**
 * Legacy Code workflow store shape (phantoma-agent-workflow).
 */
interface LegacyWorkflowAgent {
  id: string;
  name: string;
  title: string;
  type: string; // legacy AgentType union
  color: string;
  conversationId?: string | null;
}

interface LegacyModelRef {
  providerId?: string;
  provider_id?: string;
  modelId?: string;
  id?: string;
}

interface LegacyAccountRef {
  id?: string;
}

interface LegacyWorkflowAgentConfig {
  model: LegacyModelRef | null;
  account: LegacyAccountRef | null;
}

interface LegacyParticipantSnapshot {
  name: string;
  type?: string; // legacy AgentType
  color?: string;
  providerId?: string;
  modelId?: string;
}

interface LegacyWorkflowMessage {
  id: string;
  from: string;
  to: string;
  content: string;
  time: string;
  timestamp: number;
  conversationId?: string | null;
  fromInfo?: LegacyParticipantSnapshot;
  toInfo?: LegacyParticipantSnapshot;
}

interface LegacyWorkflowStoreFixture {
  configs: Record<string, LegacyWorkflowAgentConfig>;
  agents: LegacyWorkflowAgent[];
  messages: LegacyWorkflowMessage[];
}

/**
 * Map legacy WorkflowAgentId string → AgentProfileRef.
 * Assumes 'code' module for all legacy agents.
 */
const mapLegacyAgentIdToProfileRef = (legacyId: string): AgentProfileRef => {
  // Legacy IDs: orchestrator, planner, executor, reviewer, tester, recon_*, emulate_*
  // For now, map all to 'code' module. Recon/Emulate will be remapped when their modules are audited.
  const moduleId = legacyId.startsWith('recon_')
    ? 'recon'
    : legacyId.startsWith('emulate_')
      ? 'emulate'
      : 'code';
  return { moduleId, profileId: legacyId };
};

/**
 * Map legacy ParticipantSnapshot → new ParticipantSnapshot.
 */
const mapLegacyParticipantSnapshot = (
  legacy: LegacyParticipantSnapshot | undefined,
): ParticipantSnapshot | undefined => {
  if (!legacy) return undefined;
  const profile = legacy.type ? mapLegacyAgentIdToProfileRef(legacy.type) : undefined;
  return {
    name: legacy.name,
    profile,
    color: legacy.color,
    providerId: legacy.providerId,
    modelId: legacy.modelId,
  };
};

/**
 * Serialize runtime state to JSON.
 */
export const serializeWorkflowState = (state: {
  workflows: Map<string, Workflow>;
  agents: Map<string, AgentInstance>;
  configs: Map<string, AgentConfig>;
  messages: Map<string, WorkflowMessage[]>;
}): PersistedWorkflowState => {
  return {
    schemaVersion: SCHEMA_VERSION,
    workflows: Array.from(state.workflows.entries()),
    agents: Array.from(state.agents.entries()),
    configs: Array.from(state.configs.entries()),
    messages: Array.from(state.messages.entries()),
  };
};

/**
 * Hydrate persisted JSON into runtime state.
 */
export const hydrateWorkflowState = (persisted: PersistedWorkflowState): {
  workflows: Map<string, Workflow>;
  agents: Map<string, AgentInstance>;
  configs: Map<string, AgentConfig>;
  messages: Map<string, WorkflowMessage[]>;
} => {
  return {
    workflows: new Map(persisted.workflows ?? []),
    agents: new Map(persisted.agents ?? []),
    configs: new Map(persisted.configs ?? []),
    messages: new Map(persisted.messages ?? []),
  };
};

/**
 * Migrate legacy Code workflow store fixture → new runtime format.
 * Does NOT automatically run in production — only exported for explicit migration.
 */
export const migrateLegacyWorkflowStore = (
  legacy: LegacyWorkflowStoreFixture,
  defaultWorkflowId: string,
  defaultModuleScope: string | null,
): {
  workflows: Map<string, Workflow>;
  agents: Map<string, AgentInstance>;
  configs: Map<string, AgentConfig>;
  messages: Map<string, WorkflowMessage[]>;
} => {
  // Create a single default workflow for all legacy agents
  const workflow: Workflow = {
    id: defaultWorkflowId,
    moduleId: 'code',
    moduleScope: defaultModuleScope,
    orchestratorConversationId: null,
    state: 'active',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  const workflows = new Map<string, Workflow>([[workflow.id, workflow]]);

  // Map legacy agents → AgentInstance
  const agents = new Map<string, AgentInstance>();
  for (const legacyAgent of legacy.agents) {
    const profile = mapLegacyAgentIdToProfileRef(legacyAgent.id);
    const instance: AgentInstance = {
      id: legacyAgent.id, // Keep legacy ID for backward compat
      name: legacyAgent.name,
      title: legacyAgent.title,
      profile,
      color: legacyAgent.color,
      conversationId: legacyAgent.conversationId ?? null,
      workflowId: workflow.id,
      createdAt: Date.now(),
      state: 'active',
    };
    agents.set(instance.id, instance);
  }

  // Map legacy configs → AgentConfig
  const configs = new Map<string, AgentConfig>();
  for (const [agentId, legacyConfig] of Object.entries(legacy.configs)) {
    const config: AgentConfig = {
      agentInstanceId: agentId,
      providerId: legacyConfig.model?.providerId ?? legacyConfig.model?.provider_id ?? null,
      modelId: legacyConfig.model?.modelId ?? legacyConfig.model?.id ?? null,
      accountId: legacyConfig.account?.id ?? null,
    };
    configs.set(agentId, config);
  }

  // Map legacy messages → WorkflowMessage
  const messages = new Map<string, WorkflowMessage[]>();
  const workflowMessages: WorkflowMessage[] = legacy.messages.map((legacyMsg) => ({
    id: legacyMsg.id,
    workflowId: workflow.id,
    from: legacyMsg.from,
    to: legacyMsg.to,
    content: legacyMsg.content,
    time: legacyMsg.time,
    timestamp: legacyMsg.timestamp,
    conversationId: legacyMsg.conversationId ?? null,
    fromInfo: mapLegacyParticipantSnapshot(legacyMsg.fromInfo),
    toInfo: mapLegacyParticipantSnapshot(legacyMsg.toInfo),
  }));
  messages.set(workflow.id, workflowMessages);

  return { workflows, agents, configs, messages };
};

/**
 * Load legacy fixture from localStorage (if exists) and migrate.
 * Returns null if no legacy data found.
 */
export const loadAndMigrateLegacy = (
  defaultWorkflowId: string,
  defaultModuleScope: string | null,
): {
  workflows: Map<string, Workflow>;
  agents: Map<string, AgentInstance>;
  configs: Map<string, AgentConfig>;
  messages: Map<string, WorkflowMessage[]>;
} | null => {
  try {
    const raw = localStorage.getItem('phantoma-agent-workflow');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const fixture: LegacyWorkflowStoreFixture = {
      configs: parsed.state?.configs ?? {},
      agents: parsed.state?.agents ?? [],
      messages: parsed.state?.messages ?? [],
    };
    if (fixture.agents.length === 0 && fixture.messages.length === 0) return null;
    return migrateLegacyWorkflowStore(fixture, defaultWorkflowId, defaultModuleScope);
  } catch (error) {
    console.error('[workflow_persistence] Failed to load/migrate legacy store:', error);
    return null;
  }
};