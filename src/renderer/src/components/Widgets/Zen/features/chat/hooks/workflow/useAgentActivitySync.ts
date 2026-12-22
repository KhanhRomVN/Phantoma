import { useEffect } from 'react';
import type { AgentActivity, WorkflowAgentSync } from '../../../../context/WorkflowAgentContext';

export const useAgentActivitySync = (
  workflowSync: WorkflowAgentSync | null,
  isProcessing: boolean,
  isStreaming: boolean,
  isRunningTool: boolean,
) => {
  const setActivity = workflowSync?.setActivity;
  useEffect(() => {
    if (!setActivity) return;
    const next: AgentActivity = isStreaming
      ? { state: 'generating', label: 'Generating response…' }
      : isRunningTool
        ? { state: 'tool', label: 'Running tool…' }
        : isProcessing
          ? { state: 'waiting', label: 'Waiting for response…' }
          : { state: 'idle', label: 'Idle' };
    setActivity(next);
  }, [setActivity, isProcessing, isStreaming, isRunningTool]);

  useEffect(() => () => setActivity?.({ state: 'idle', label: 'Idle' }), [setActivity]);
};
