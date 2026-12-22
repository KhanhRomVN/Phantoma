import { createContext, useContext } from 'react';
import { WorkflowAgentId } from '../features/chat/types/workflow_agent.types';

const AGENT_MESSAGE_REGEX = /<agent-message from="([^"]+)">\n([\s\S]*?)\n<\/agent-message>/;

export const wrapAgentMessage = (from: string, content: string): string =>
  `<agent-message from="${from}">\n${content}\n</agent-message>`;

export const parseAgentMessage = (content: string): { from: string; body: string } | null => {
  const match = content.match(AGENT_MESSAGE_REGEX);
  return match ? { from: match[1], body: match[2] } : null;
};

export interface WorkflowAgentInfo {
  name: string;
  color?: string;
  providerId?: string;
  modelId?: string;
  email?: string;
  faviconUrl?: string;
}

export interface AgentActivity {
  state: 'idle' | 'waiting' | 'generating' | 'tool' | 'approval';
  label: string;
}

export interface WorkflowAgentSync {
  activity?: Record<string, AgentActivity>;
  setActivity?: (activity: AgentActivity) => void;
  agentId: string;
  agentType?: WorkflowAgentId;
  model: any;
  account: any;
  accountAgents?: Record<string, string[]>;
  setModel: (model: any) => void;
  setAccount: (account: any) => void;
  inbox?: { from: string; content: string }[];
  /** Remove the oldest inbox item once it has been handed to the chat. */
  shiftInbox?: () => void;
  /** Called when the user types and sends a message in this Zen tab (mirrors it into the workflow conversation). */
  notifyUserMessage?: (content: string) => void;
  /** Directory of workflow agents (keyed by agent id) so Zen can render messages exchanged between agents without knowing the host module's store. */
  agents?: Record<string, WorkflowAgentInfo>;
  /** Focus the panel/tab of another agent. */
  focusAgent?: (agentId: string) => void;
}

export const WorkflowAgentContext = createContext<WorkflowAgentSync | null>(null);

export const useWorkflowAgentSync = (): WorkflowAgentSync | null =>
  useContext(WorkflowAgentContext);

export const AccountAgentsContext = createContext<Record<string, string[]> | undefined>(undefined);

export const useAccountAgents = (): Record<string, string[]> | undefined =>
  useContext(AccountAgentsContext);
