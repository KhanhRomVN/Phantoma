import type { TagDefinition } from '../types/tool/tag.types';

// ===== CORE TAG REGISTRY (cross-module tool calls) =====
/**
 * Tool call dùng chung cho mọi module (markdown, thinking, question, conversation_title) —
 * tự động được phép, không cần xác nhận. Mỗi tool call tự quyết định cách xử lý của nó.
 */
export const CORE_TAG_REGISTRY: Record<string, TagDefinition> = {
  markdown: {
    id: 'markdown',
    features: { clickable: false },
  },
  thinking: {
    id: 'thinking',
    features: { clickable: false },
  },
  question: {
    id: 'question',
    features: { clickable: false },
  },
  conversation_title: {
    id: 'conversation_title',
    title: 'Set Conversation Title',
    features: { clickable: false },
  },
};

const readOnly = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const mutating = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };
const destructive = { readOnlyHint: false, destructiveHint: true, openWorldHint: false };

export const WORKFLOW_TAG_REGISTRY: Record<string, TagDefinition> = {
  list_agents: {
    id: 'list_agents',
    title: 'LIST AGENTS',
    timeout: 10000,
    mcp: {
      title: 'List Agents',
      description: 'List the agents of the current workspace workflow.',
      inputSchema: { type: 'object', properties: {} },
      annotations: readOnly,
    },
  },

  create_agent: {
    id: 'create_agent',
    title: 'CREATE AGENT',
    timeout: 30000,
    mcp: {
      title: 'Create Agent',
      description:
        'Create an agent and open its Zen tab. agent_id must be unique snake_case. provider_id, model_id and account_id are optional but must be given together.',
      inputSchema: {
        type: 'object',
        properties: {
          agent_id: { type: 'string', description: 'Unique snake_case id' },
          agent_type: { type: 'string', description: 'Agent type (e.g. executor, planner)' },
          agent_name: { type: 'string', description: 'Display name' },
          provider_id: { type: 'string', description: 'Provider id (optional)' },
          model_id: { type: 'string', description: 'Model id (optional)' },
          account_id: { type: 'string', description: 'Account id (optional)' },
          account_email: { type: 'string', description: 'Account email (optional)' },
        },
        required: ['agent_id', 'agent_type', 'agent_name'],
      },
      annotations: mutating,
    },
  },

  send_message: {
    id: 'send_message',
    title: 'SEND MESSAGE',
    timeout: 30000,
    mcp: {
      title: 'Send Message',
      description:
        'Send a message to an existing agent whose Zen tab is open. Create the agent first with create_agent.',
      inputSchema: {
        type: 'object',
        properties: {
          agent_id: { type: 'string', description: 'Target agent id' },
          message: { type: 'string', description: 'Self-contained message' },
        },
        required: ['agent_id', 'message'],
      },
      annotations: mutating,
    },
  },

  delete_agent: {
    id: 'delete_agent',
    title: 'DELETE AGENT',
    timeout: 10000,
    mcp: {
      title: 'Delete Agent',
      description: 'Delete an agent and close its Zen tab. The orchestrator cannot be deleted.',
      inputSchema: {
        type: 'object',
        properties: { agent_id: { type: 'string', description: 'Agent id' } },
        required: ['agent_id'],
      },
      annotations: destructive,
    },
  },
};
