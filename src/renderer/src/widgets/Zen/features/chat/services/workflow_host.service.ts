export interface WorkflowHost {
  openAgentPanel: (agentId: string, title: string) => Promise<boolean>;
  closeAgentPanel: (agentId: string) => void;
  isOrchestratorTabOpen: () => boolean;
}

const hosts = new Map<string, WorkflowHost>();

export const registerWorkflowHost = (moduleId: string, host: WorkflowHost): void => {
  hosts.set(moduleId, host);
};

export const getWorkflowHost = (): WorkflowHost | undefined =>
  hosts.get((window as any).__activeFeature);
