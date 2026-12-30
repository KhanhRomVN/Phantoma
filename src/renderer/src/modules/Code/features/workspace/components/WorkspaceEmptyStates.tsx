/**
 * Empty states:
 *  - EmptyState          → no project selected
 *  - WorkspaceEmptyState → project selected but no panels open
 */

import { memo, useState, type ReactNode } from 'react';
import {
  Plus,
  Terminal as TerminalIcon,
  Globe,
  FolderOpen,
  GitBranch,
  LayoutGrid,
} from 'lucide-react';
import { OpenProjectModal, CreateProjectModal } from '../../projects';

// ─── Shared pieces ────────────────────────────────────────────────────

// Full class names must be written out so Tailwind can detect them.
const ACCENTS = {
  primary: {
    hover: 'hover:border-primary/50',
    icon: 'text-primary bg-primary/10 group-hover:bg-primary/20',
  },
  info: { hover: 'hover:border-info/50', icon: 'text-info bg-info/10 group-hover:bg-info/20' },
  warn: { hover: 'hover:border-warn/50', icon: 'text-warn bg-warn/10 group-hover:bg-warn/20' },
  success: {
    hover: 'hover:border-success/50',
    icon: 'text-success bg-success/10 group-hover:bg-success/20',
  },
  purple: { hover: 'hover:border-purple/50', icon: 'text-purple bg-purple/10' },
} as const;

type Accent = keyof typeof ACCENTS;

function ActionCard({
  icon,
  title,
  subtitle,
  accent,
  iconClassName,
  onClick,
  disabled,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  accent: Accent;
  iconClassName?: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`group flex items-center gap-3 text-left px-3 py-2.5 rounded-xl border border-border bg-card-background hover:outline hover:outline-1 hover:outline-dashed hover:outline-text-secondary ${
        disabled ? 'cursor-not-allowed opacity-50' : ''
      }`}
    >
      <span
        className={`w-8 h-8 rounded-lg grid place-items-center shrink-0 ${iconClassName ?? ACCENTS[accent].icon}`}
      >
        {icon}
      </span>
      <span>
        <strong className="block text-[12.5px] font-medium text-text-primary">{title}</strong>
        <small className="block text-[11px] text-text-secondary">{subtitle}</small>
      </span>
    </button>
  );
}

/** Stacked-cards artwork with a centered icon. */
function CardStackArt({ children }: { children: ReactNode }) {
  return (
    <div className="relative w-[92px] h-[92px] mb-5">
      <i className="absolute inset-0 rounded-[22px] border border-border bg-card-background transform rotate-[-8deg]" />
      <i className="absolute inset-0 rounded-[22px] border border-transparent bg-card-hover transform rotate-[5deg]" />
      <i className="absolute inset-0 rounded-[22px] border border-primary/50 bg-card-background shadow-[0_8px_30px_rgba(255,106,31,0.2)] grid place-items-center text-primary">
        {children}
      </i>
    </div>
  );
}

function EmptyStateShell({ children }: { children: ReactNode }) {
  return (
    <div className="w-full h-full flex items-center justify-center bg-background relative overflow-hidden p-6">
      {/* Subtle glow background */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.05]">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full bg-primary blur-[130px]" />
      </div>
      <div className="relative z-10 text-center max-w-[740px] w-full flex flex-col items-center justify-center">
        {children}
      </div>
    </div>
  );
}

// ─── No project selected ──────────────────────────────────────────────

const AGENT_LANES = [
  {
    role: 'planner',
    path: 'M40 76C40 112 96 92 120 92H176',
    y: 92,
    stroke: 'stroke-info',
    fill: 'fill-info',
    delay: 0,
  },
  {
    role: 'executor',
    path: 'M40 156C40 192 96 180 120 180H176',
    y: 180,
    stroke: 'stroke-primary',
    fill: 'fill-primary',
    delay: 0.9,
  },
  {
    role: 'reviewer',
    path: 'M40 236C40 272 96 268 120 268H176',
    y: 268,
    stroke: 'stroke-success',
    fill: 'fill-success',
    delay: 1.8,
  },
];

/** Agents working on their own branches off main, each with a live session window. */
function AgentBranchesArt() {
  return (
    <svg viewBox="0 0 340 340" className="w-full" aria-hidden>
      <defs>
        <pattern id="empty-dots" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1" className="fill-text-secondary/25" />
        </pattern>
        <radialGradient id="empty-fade">
          <stop offset="0.45" stopColor="white" />
          <stop offset="1" stopColor="black" />
        </radialGradient>
        <mask id="empty-mask">
          <rect width="340" height="340" fill="url(#empty-fade)" />
        </mask>
      </defs>
      <rect width="340" height="340" fill="url(#empty-dots)" mask="url(#empty-mask)" />

      <path d="M40 24V316" fill="none" strokeWidth="2" className="stroke-border" />
      <text x="52" y="30" className="fill-text-secondary text-[11px]">main</text>

      {AGENT_LANES.map(({ role, path, y, stroke, fill, delay }) => (
        <g key={role}>
          <path d={path} fill="none" strokeWidth="2" className={`${stroke} opacity-50`} />
          <circle
            cx="40"
            cy={y - 16}
            r="5"
            strokeWidth="2"
            className={`fill-background ${stroke}`}
          />
          <g className="motion-reduce:hidden">
            <circle r="3.5" className={fill}>
              <animateMotion path={path} dur="2.7s" begin={`${delay}s`} repeatCount="indefinite" />
            </circle>
          </g>

          <g transform={`translate(176 ${y - 32})`}>
            <rect width="148" height="64" rx="10" className="fill-card-background stroke-border" />
            <circle cx="16" cy="18" r="4" className={`${fill} motion-safe:animate-pulse`} />
            <text x="27" y="22" className="fill-text-primary text-[11px] font-medium">
              {role}
            </text>
            <rect x="12" y="34" width="104" height="5" rx="2.5" className="fill-text-secondary/25" />
            <rect x="12" y="46" height="5" rx="2.5" width="72" className={`${fill} opacity-60`}>
              {!window.matchMedia('(prefers-reduced-motion: reduce)').matches && (
                <animate
                  attributeName="width"
                  values="20;112;20"
                  dur="5.4s"
                  begin={`${delay}s`}
                  repeatCount="indefinite"
                />
              )}
            </rect>
          </g>
        </g>
      ))}
    </svg>
  );
}

function LaunchRow({
  icon,
  title,
  subtitle,
  shortcut,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  shortcut?: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group flex w-full items-center gap-4 rounded-lg px-3 py-3 text-left transition-colors hover:bg-card-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span className="text-text-secondary group-hover:text-primary">{icon}</span>
      <span className="flex-1 min-w-0">
        <strong className="block text-[13px] font-medium text-text-primary">{title}</strong>
        <small className="block text-[11.5px] text-text-secondary">{subtitle}</small>
      </span>
      {shortcut && (
        <kbd className="shrink-0 rounded border border-border px-1.5 py-0.5 text-[10.5px] text-text-secondary">
          {shortcut}
        </kbd>
      )}
    </button>
  );
}

export const EmptyState = memo(function EmptyState() {
  const [openModalVisible, setOpenModalVisible] = useState(false);
  const [createModalVisible, setCreateModalVisible] = useState(false);

  return (
    <div className="w-full h-full flex overflow-auto bg-background p-8">
      <div className="m-auto flex w-full max-w-[820px] items-center gap-12">
        <div className="hidden xl:flex w-[380px] shrink-0 justify-center">
          <AgentBranchesArt />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-[22px] font-semibold tracking-tight text-text-primary">
            Select a project to get started
          </h1>
          <p className="mt-2 mb-5 text-[12.5px] leading-relaxed text-text-secondary">
            Pick one in the sidebar, or bring in a new one.
          </p>
          <div className="-mx-3 divide-y divide-border/60">
            <LaunchRow
              icon={<FolderOpen className="w-[18px] h-[18px]" />}
              title="Open project"
              subtitle="Choose a folder on disk"
              shortcut="Ctrl O"
              onClick={() => setOpenModalVisible(true)}
            />
            <LaunchRow
              icon={<Plus className="w-[18px] h-[18px]" />}
              title="New project"
              subtitle="Start from an empty template"
              shortcut="Ctrl N"
              onClick={() => setCreateModalVisible(true)}
            />
            <LaunchRow
              icon={<GitBranch className="w-[18px] h-[18px]" />}
              title="Clone from Git"
              subtitle="Paste a repository URL"
              onClick={() => setOpenModalVisible(true)}
            />
          </div>
        </div>
      </div>

      <OpenProjectModal isOpen={openModalVisible} onClose={() => setOpenModalVisible(false)} />
      <CreateProjectModal
        isOpen={createModalVisible}
        onClose={() => setCreateModalVisible(false)}
      />
    </div>
  );
});
EmptyState.displayName = 'EmptyState';

// ─── Project selected, no panels ──────────────────────────────────────

export type EmptyWorkspaceAction = 'browser' | 'terminal' | 'agent';

export const WorkspaceEmptyState = memo(function WorkspaceEmptyState({
  onAddPanel,
}: {
  onAddPanel?: (action: EmptyWorkspaceAction) => void;
}) {
  const handleAction = (action: EmptyWorkspaceAction) => {
    if (onAddPanel) {
      onAddPanel(action);
    } else {
      // Fallback: dispatch event if prop not passed
      window.dispatchEvent(new CustomEvent('phantoma:add-workspace-panel', { detail: action }));
    }
  };

  return (
    <EmptyStateShell>
      <CardStackArt>
        <LayoutGrid className="w-9 h-9 stroke-[1.4]" />
      </CardStackArt>

      <h1 className="text-[17px] font-semibold text-text-primary mb-1.5">Workspace is empty</h1>
      <p className="text-sub text-[12.5px] max-w-[420px] text-text-secondary leading-relaxed">
        Open browser, terminal, agent, or markdown and drag tabs to split the workspace into up to 4
        panes.
      </p>

      <div className="grid grid-cols-2 gap-2.5 mt-6 w-full">
        <ActionCard
          accent="primary"
          icon={<Globe className="w-4 h-4" />}
          title="Browser"
          subtitle="Preview localhost:5173"
          onClick={() => handleAction('browser')}
        />
        <ActionCard
          accent="success"
          icon={<TerminalIcon className="w-4 h-4" />}
          title="Terminal"
          subtitle="Run commands in project"
          onClick={() => handleAction('terminal')}
        />
        <ActionCard
          accent="warn"
          iconClassName="bg-text-secondary/20"
          icon={<img src="/images/zen-logo.png" alt="Zen" className="w-4 h-4 object-contain" />}
          title="Zen"
          subtitle="Assign task to agent"
          onClick={() => handleAction('agent')}
        />
      </div>
    </EmptyStateShell>
  );
});
WorkspaceEmptyState.displayName = 'WorkspaceEmptyState';
