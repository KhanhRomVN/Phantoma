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
import { makeAgentKey } from '../types/agent_instance.types';
import type { WorkflowMessage, ParticipantSnapshot } from '../types/workflow_message.types';
import { USER_ID } from '../types/workflow_message.types';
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
  _defaultWorkflowId: string,
  defaultModuleScope: string | null,
): {
  workflows: Map<string, Workflow>;
  agents: Map<string, AgentInstance>;
  configs: Map<string, AgentConfig>;
  messages: Map<string, WorkflowMessage[]>;
} => {
  // Collect unique conversationIds from agents and messages
  const conversationIds = new Set<string | null>();
  for (const agent of legacy.agents) {
    conversationIds.add(agent.conversationId ?? null);
  }
  for (const msg of legacy.messages) {
    conversationIds.add(msg.conversationId ?? null);
  }

  // Group agents by conversationId
  const conversationGroups = new Map<string | null, LegacyWorkflowAgent[]>();
  for (const agent of legacy.agents) {
    const convId = agent.conversationId ?? null;
    if (!conversationGroups.has(convId)) conversationGroups.set(convId, []);
    conversationGroups.get(convId)!.push(agent);
  }

  const workflows = new Map<string, Workflow>();
  const agents = new Map<string, AgentInstance>();
  const configs = new Map<string, AgentConfig>();
  const messages = new Map<string, WorkflowMessage[]>();

  // Create one Workflow per conversationId
  for (const convId of conversationIds) {
    const groupAgents = conversationGroups.get(convId) ?? [];
    const workflowId = convId ?? 'orphan';
    const workflow: Workflow = {
      id: workflowId,
      moduleId: 'code',
      moduleScope: defaultModuleScope,
      orchestratorConversationId: convId,
      state: 'active',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    workflows.set(workflow.id, workflow);

    // Migrate agents in this group
    for (const legacyAgent of groupAgents) {
      const profile = mapLegacyAgentIdToProfileRef(legacyAgent.id);
      const localId = legacyAgent.id;
      const instanceKey = makeAgentKey(workflowId, localId);
      const instance: AgentInstance = {
        id: instanceKey,
        localId,
        name: legacyAgent.name,
        title: legacyAgent.title,
        profile,
        color: legacyAgent.color,
        conversationId: legacyAgent.conversationId ?? null,
        workflowId,
        createdAt: Date.now(),
        state: 'active',
      };
      agents.set(instanceKey, instance);

      // Migrate config
      const legacyConfig = legacy.configs[legacyAgent.id];
      if (legacyConfig) {
        const config: AgentConfig = {
          agentInstanceId: instanceKey,
          providerId: legacyConfig.model?.providerId ?? legacyConfig.model?.provider_id ?? null,
          modelId: legacyConfig.model?.modelId ?? legacyConfig.model?.id ?? null,
          accountId: legacyConfig.account?.id ?? null,
        };
        configs.set(instanceKey, config);
      }
    }

    // Duplicate orchestrator into each workflow (if not already present)
    const hasOrchestrator = groupAgents.some((a) => a.id === 'orchestrator');
    if (!hasOrchestrator && convId) {
      const legacyOrchestrator = legacy.agents.find((a) => a.id === 'orchestrator');
      const profile = mapLegacyAgentIdToProfileRef('orchestrator');
      const instanceKey = makeAgentKey(workflowId, 'orchestrator');
      const instance: AgentInstance = {
        id: instanceKey,
        localId: 'orchestrator',
        name: legacyOrchestrator?.name ?? 'Orchestrator',
        title: legacyOrchestrator?.title ?? 'Orchestrator',
        profile,
        color: legacyOrchestrator?.color ?? '#8b5cf6',
        conversationId: convId,
        workflowId,
        createdAt: Date.now(),
        state: 'active',
      };
      agents.set(instanceKey, instance);

      // Copy orchestrator config
      const legacyOrchestratorConfig = legacy.configs['orchestrator'];
      if (legacyOrchestratorConfig) {
        const config: AgentConfig = {
          agentInstanceId: instanceKey,
          providerId:
            legacyOrchestratorConfig.model?.providerId ??
            legacyOrchestratorConfig.model?.provider_id ??
            null,
          modelId: legacyOrchestratorConfig.model?.modelId ?? legacyOrchestratorConfig.model?.id ?? null,
          accountId: legacyOrchestratorConfig.account?.id ?? null,
        };
        configs.set(instanceKey, config);
      }
    }

    // Migrate messages for this workflow
    const workflowMessages: WorkflowMessage[] = legacy.messages
      .filter((msg) => (msg.conversationId ?? null) === convId)
      .map((legacyMsg) => {
        // USER_ID không được prefix, giữ nguyên
        const fromKey = legacyMsg.from === USER_ID ? USER_ID : makeAgentKey(workflowId, legacyMsg.from);
        const toKey = legacyMsg.to === USER_ID ? USER_ID : makeAgentKey(workflowId, legacyMsg.to);
        return {
          id: legacyMsg.id,
          workflowId,
          from: fromKey,
          to: toKey,
          content: legacyMsg.content,
          time: legacyMsg.time,
          timestamp: legacyMsg.timestamp,
          conversationId: legacyMsg.conversationId ?? null,
          fromInfo: mapLegacyParticipantSnapshot(legacyMsg.fromInfo),
          toInfo: mapLegacyParticipantSnapshot(legacyMsg.toInfo),
        };
      });
    if (workflowMessages.length > 0) {
      messages.set(workflowId, workflowMessages);
    }
  }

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