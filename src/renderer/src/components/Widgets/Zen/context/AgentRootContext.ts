import { createContext, useContext } from 'react';

export const AgentRootContext = createContext<HTMLElement | null>(null);

export const useAgentRoot = (): HTMLElement | null => useContext(AgentRootContext);
