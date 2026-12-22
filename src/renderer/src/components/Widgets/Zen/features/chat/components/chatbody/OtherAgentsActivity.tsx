import React from 'react';
import { useWorkflowAgentSync } from '@renderer/components/Widgets/Zen/context/WorkflowAgentContext';

const OtherAgentsActivity: React.FC = () => {
  const sync = useWorkflowAgentSync();
  const rows = Object.entries(sync?.activity ?? {}).filter(
    ([id, act]) => id !== sync?.agentId && act.state !== 'idle' && sync?.agents?.[id],
  );
  if (!rows.length) return null;

  return (
    <div className="flex flex-col gap-1 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-widest text-text-secondary">
        Other agents running {rows.length}
      </div>
      {rows.map(([id, act]) => (
        <button
          key={id}
          onClick={() => sync?.focusAgent?.(id)}
          className="flex items-center gap-2.5 px-2.5 py-1.5 text-xs text-left border-l-2 cursor-pointer"
          style={{ borderColor: sync?.agents?.[id].color }}
        >
          <span className="font-semibold shrink-0" style={{ color: sync?.agents?.[id].color }}>
            {sync?.agents?.[id].name}
          </span>
          <span className="truncate text-text-secondary animate-pulse">{act.label}</span>
        </button>
      ))}
    </div>
  );
};

export default OtherAgentsActivity;
