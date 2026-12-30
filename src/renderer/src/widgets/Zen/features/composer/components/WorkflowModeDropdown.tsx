import React from 'react';
import { User, Users } from 'lucide-react';
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
} from '@renderer/components/ui/Dropdown';

const WORKFLOW_MODES = [
  { id: 'standard', name: 'Standard', shortDesc: 'One agent handles the whole task', color: '#4fc1ff', icon: User },
  { id: 'delegation', name: 'Delegation', shortDesc: 'Orchestrator coordinates specialized agents', color: '#c084fc', icon: Users },
] as const;

export type WorkflowModeId = (typeof WORKFLOW_MODES)[number]['id'];

const WorkflowModeDropdown: React.FC<{
  currentMode: WorkflowModeId;
  onSelect: (mode: WorkflowModeId) => void;
}> = ({
  currentMode,
  onSelect,
}) => {
  const current =
    WORKFLOW_MODES.find((mode) => mode.id === currentMode) ?? WORKFLOW_MODES[0];

  return (
    <Dropdown side="top" align="start" sideOffset={6} width={300}>
      <DropdownTrigger asChild>
        <button
          type="button"
          className="zen-wf"
          title={`Workflow: ${current.name}`}
          style={
            {
              "--wf": current.color,
              display: "flex",
              alignItems: "center",
              gap: "6px",
              height: "22px",
              padding: "0 9px 0 0",
              overflow: "hidden",
              borderRadius: "5px",
              border: "none",
              outline: "none",
              color: "var(--text-secondary)",
              fontSize: "11px",
              fontWeight: 600,
              cursor: "pointer",
            } as React.CSSProperties
          }
        >
          <style>{`
            .zen-wf { background: rgba(128,128,128,0.12); }
            .zen-wf:hover, .zen-wf:focus-visible { background: rgba(128,128,128,0.2); }
          `}</style>
          <span
            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "24px", height: "100%", borderRadius: "5px 0 0 5px", background: "color-mix(in srgb, var(--wf) 22%, transparent)" }}
          >
            <current.icon size={11} color={current.color} />
          </span>
          {current.name}
        </button>
      </DropdownTrigger>
      <DropdownContent size="lg">
        <div>
          {WORKFLOW_MODES.map((mode) => {
          const active = mode.id === current.id;
          return (
            <DropdownItem
              key={mode.id}
              onClick={() => onSelect(mode.id)}
              noPadding
              className="!rounded-none !gap-0"
            >
              <div
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '8px 12px',
                  borderLeft: `3px solid ${active ? mode.color : 'transparent'}`,
                  background: active ? `color-mix(in srgb, ${mode.color} 10%, transparent)` : 'transparent',
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '28px',
                    height: '28px',
                    flexShrink: 0,
                    borderRadius: '7px',
                    background: `color-mix(in srgb, ${mode.color} 15%, transparent)`,
                    color: mode.color,
                  }}
                >
                  <mode.icon size={14} />
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 600, marginBottom: '3px' }}>
                    {mode.name}
                    {active && (
                      <span style={{ marginLeft: '6px', fontSize: '9px', color: mode.color }}>●</span>
                    )}
                  </div>
                  <div className="text-text-secondary truncate" style={{ fontSize: '10.5px', lineHeight: 1.35 }}>
                    {mode.shortDesc}
                  </div>
                </div>
              </div>
            </DropdownItem>
          );
        })}
      </div>
      </DropdownContent>
    </Dropdown>
  );
};

export default WorkflowModeDropdown;