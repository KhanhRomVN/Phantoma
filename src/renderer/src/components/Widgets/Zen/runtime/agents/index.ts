/**
 * ------------------------------------------------------------------
 * Zen Runtime Agents — Public API
 * ------------------------------------------------------------------
 * Barrel export cho runtime agents module.
 * Exports:
 * - Types từ types/*
 * - Context provider và hooks
 * - Public façade functions (nếu cần)
 *
 * Internal exports (không public):
 * - useWorkflowRuntimeStore (store nội bộ, không export)
 * ------------------------------------------------------------------
 */

// Types
export type {
  Workflow,
  WorkflowState,
} from './types/workflow.types';
export type {
  AgentInstance,
} from './types/agent_instance.types';
export type {
  WorkflowMessage,
  ParticipantSnapshot,
} from './types/workflow_message.types';
export { USER_ID } from './types/workflow_message.types';
export type {
  WorkflowInboxItem,
  InboxDeliveryState,
} from './types/workflow_inbox.types';
export type {
  AgentActivity,
  AgentActivityEvent,
  AgentActivityState,
} from './types/agent_activity.types';
export type {
  AgentUsage,
  AgentUsageEvent,
  TokenUsageBreakdown,
} from './types/agent_usage.types';
export type {
  AgentProfileDefinition,
  AgentProfileRef,
} from './types/agent_profile.types';

// Context
export {
  AgentRuntimeProvider,
  useAgentRuntime,
  type AgentRuntimeContextValue,
  type AgentRuntimeProviderProps,
  type ToolPolicy,
} from './context/AgentRuntimeContext';

// Store exports (AgentConfig only, NOT useWorkflowRuntimeStore)
export type { AgentConfig } from './stores/workflow.store';

// Persistence service (public for migration)
export {
  serializeWorkflowState,
  hydrateWorkflowState,
  migrateLegacyWorkflowStore,
  loadAndMigrateLegacy,
  SCHEMA_VERSION,
  type PersistedWorkflowState,
} from './services/workflow_persistence.service';