/**
 * ------------------------------------------------------------------
 * Block Toolkit
 * ------------------------------------------------------------------
 * Gộp executor/parser/renderer của các workflow block (create_agent,
 * delete_agent, list_agents, send_message) để module (vd Code) đăng ký
 * vào ZenModule.executors/parsers/renderers.
 *
 * Đồng bộ từ Zen VSCode: implementation chuyển từ tools/ cũ sang
 * blocks/ — executor là CLASS ToolExecutor (execute(action, context))
 * nên wrapper bọc gọi qua instance; parser/render giữ tên cũ.
 * ------------------------------------------------------------------
 */

// ── create_agent ──
import { CreateAgentExecutor } from './create-agent/create-agent.executor';
import { parseCreateAgent } from './create-agent/create-agent.parser';
import { CreateAgentRenderer } from './create-agent/create-agent.renderer';

// ── delete_agent ──
import { DeleteAgentExecutor } from './delete-agent/delete-agent.executor';
import { parseDeleteAgent } from './delete-agent/delete-agent.parser';
import { DeleteAgentRenderer } from './delete-agent/delete-agent.renderer';

// ── list_agents ──
import { ListAgentsExecutor } from './list-agents/list-agents.executor';
import { parseListAgents } from './list-agents/list-agents.parser';
import { ListAgentsRenderer } from './list-agents/list-agents.renderer';

// ── send_message ──
import { SendMessageExecutor } from './send-message/send-message.executor';
import { parseSendMessage } from './send-message/send-message.parser';
import { SendMessageRenderer } from './send-message/send-message.renderer';

export const workflowToolkit = {
  executors: {
    list_agents: async () => new ListAgentsExecutor().execute(),
    create_agent: async (a: any) => new CreateAgentExecutor().execute(a),
    send_message: async (a: any, ctx?: any) =>
      new SendMessageExecutor().execute(a, ctx),
    delete_agent: async (a: any) => new DeleteAgentExecutor().execute(a),
  },
  parsers: {
    list_agents: parseListAgents,
    create_agent: parseCreateAgent,
    send_message: parseSendMessage,
    delete_agent: parseDeleteAgent,
  },
  renderers: {
    list_agents: ListAgentsRenderer,
    create_agent: CreateAgentRenderer,
    send_message: SendMessageRenderer,
    delete_agent: DeleteAgentRenderer,
  },
};
