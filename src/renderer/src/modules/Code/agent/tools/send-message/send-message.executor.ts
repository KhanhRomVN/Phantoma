/**
 * ------------------------------------------------------------------
 * Send Message Executor
 * ------------------------------------------------------------------
 * Thực thi tool send_message: gửi tin nhắn từ agent hiện tại tới agent
 * đích, ghi vào workflow store và đưa vào inbox của Zen tab đích.
 *
 * Main functions:
 * - executeSendMessage() : Validate agent đích/tab đang mở và gửi tin nhắn
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
// ── Stores ──
import { isAgentInCurrentWorkflow, useWorkflowStore } from '../../stores/workflow.store';
import { useCodeStore } from '../../../shared/stores/code.store';

// ─── Functions ───────────────────────────────────────────────────────────────
async function executeSendMessageImpl(
  params: {
    agent_id?: string;
    message?: string;
    _validationError?: string;
  },
  ctx?: { workflowAgentId?: string | null },
): Promise<string | null> {
  if (params._validationError) {
    return `[send_message] Result: Error - ${params._validationError}`;
  }

  const { agent_id, message } = params;

  if (!agent_id || !message) {
    return `[send_message] Result: Error - Missing agent_id or message`;
  }

  // Add message to workflow store
  const store = useWorkflowStore.getState();

  // Check if target agent exists
  const targetAgent = store.getAgent(agent_id);
  if (!targetAgent) {
    return `[send_message] Result: Error - Agent '${agent_id}' does not exist. Create it first with create_agent.`;
  }

  const from = ctx?.workflowAgentId ?? 'orchestrator';

  if (agent_id === from) {
    return `[send_message] Result: Error - An agent cannot send a message to itself`;
  }

  const codeState = useCodeStore.getState();
  const targetTabOpen =
    agent_id === 'orchestrator'
      ? codeState.projects
          .find((p) => p.id === codeState.currentProjectId)
          ?.workspacePanels?.some(
            (p) =>
              p.workflowAgentId === agent_id && p.sessionId === codeState.activeWorkspaceSessionId,
          )
      : isAgentInCurrentWorkflow(targetAgent);
  if (!targetTabOpen) {
    return `[send_message] Result: Error - The Zen tab of agent '${agent_id}' is not open, so the message was not delivered. Ask the user to reopen it${agent_id === 'orchestrator' ? '' : ' or create the agent again with create_agent'}.`;
  }

  // Format time (HH:MM)
  const now = new Date();
  const time = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

  store.addMessage({
    from,
    to: agent_id,
    content: message,
    time,
  });
  store.enqueueInbox(agent_id, { from, content: message });

  return `[send_message to '${agent_id}'] Result: Message sent successfully (${message.length} characters)`;
}

export async function executeSendMessage(
  ...args: Parameters<typeof executeSendMessageImpl>
): Promise<string | null> {
  try {
    const result = await executeSendMessageImpl(...args);
    return result;
  } catch (error) {
    console.error('[SendMessage] threw', error);
    throw error;
  }
}
